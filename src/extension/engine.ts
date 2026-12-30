import { INITIAL_STATS, MAX_LOGS, parseDiscordUrl } from '../shared/defaults';
import { logEngineEvent } from '../shared/banner';
import { compileMatcher, isChannelAllowed, normalizeButtonText, type CompiledMatcher } from '../shared/matcher';
import { playChime } from '../shared/sound';
import type { DiscordContextInfo, EngineMode, LogEntry, QueueSettings, RuntimeStats, SoundPack } from '../shared/types';

export interface EngineCallbacks {
  onStateChange: (stats: RuntimeStats, context: DiscordContextInfo, latestLog?: LogEntry) => void;
  onNotify: (payload: {
    title: string;
    message: string;
    label: string;
    latencyMs: number;
    channelName: string;
  }) => void;
  onEmailAlert: (payload: {
    label: string;
    channelName: string;
    latencyMs: number;
    engineMode: EngineMode;
  }) => void;
  onPlaySoundFallback: (payload: {
    soundVolume: number;
    variant: 'join' | 'dry' | 'start';
    soundPack: SoundPack;
  }) => void;
}

const CLICKABLE_SELECTOR = 'button, [role="button"]';

export class QueueEngine {
  private settings: QueueSettings;
  private stats: RuntimeStats;
  private logs: LogEntry[];
  private callbacks: EngineCallbacks;
  private matcher: CompiledMatcher;

  private observer: MutationObserver | null = null;
  private observedTarget: HTMLElement | null = null;
  private rootObserver: MutationObserver | null = null;
  private pollTimer: number | null = null;
  private rafId: number | null = null;
  private urlTimer: number | null = null;
  private pulseDecayTimer: number | null = null;
  private alarmTimer: number | null = null;
  private lastSoundAt = 0;
  private inFlightClick = false;
  private lastUrl = '';
  private lastPollTick = 0;

  private preExistingButtons = new WeakSet<HTMLElement>();
  private nodeCooldowns = new WeakMap<HTMLElement, number>();
  private skipLogCooldowns = new WeakMap<HTMLElement, number>();
  private messageKeyCooldowns = new Map<string, number>();

  private latencySum = 0;
  private latencyCount = 0;
  private lastEmitAt = 0;
  private emitQueued = false;

  constructor(
    initialSettings: QueueSettings,
    initialStats: RuntimeStats,
    initialLogs: LogEntry[],
    callbacks: EngineCallbacks,
  ) {
    this.settings = initialSettings;
    this.stats = { ...INITIAL_STATS, ...initialStats, isRunning: false, activityLevel: 0 };
    this.logs = initialLogs;
    this.callbacks = callbacks;
    this.matcher = compileMatcher(initialSettings);
    if (initialStats.avgLatencyMs !== null && initialStats.totalClicks > 0) {
      this.latencySum = initialStats.avgLatencyMs * initialStats.totalClicks;
      this.latencyCount = initialStats.totalClicks;
    }
    this.lastUrl = location.href;
    this.bindVisibilityListeners();
  }

  private bindVisibilityListeners(): void {
    document.addEventListener('visibilitychange', () => {
      this.stats.tabThrottled = document.hidden && this.settings.engineMode === 'poll';
      this.scheduleEmit(true);
    });
    window.addEventListener('popstate', () => this.handleRouteChange());
  }

  public getContext(): DiscordContextInfo {
    const parsed = parseDiscordUrl(location.href);
    return {
      isDiscordTab: parsed.isDiscord,
      tabId: null,
      url: location.href,
      guildId: parsed.guildId,
      channelId: parsed.channelId,
      channelName: this.extractChannelName(),
      connected: true,
    };
  }

  public getStats(): RuntimeStats {
    return { ...this.stats };
  }

  public getLogs(): LogEntry[] {
    return this.logs;
  }

  public getSettings(): QueueSettings {
    return this.settings;
  }

  public updateSettings(next: QueueSettings): void {
    const engineChanged =
      next.engineMode !== this.settings.engineMode || next.pollIntervalMs !== this.settings.pollIntervalMs;
    this.settings = next;
    this.matcher = compileMatcher(next);

    if (this.stats.isRunning && engineChanged) {
      this.teardownLoops();
      this.setupLoops();
    }
    this.stats.tabThrottled = document.hidden && next.engineMode === 'poll';
    this.scheduleEmit(true);
  }

  public clearLogs(): void {
    this.logs = [];
    this.scheduleEmit(true);
  }

  public resetStats(): void {
    this.stats = {
      ...INITIAL_STATS,
      isRunning: this.stats.isRunning,
      startedAt: this.stats.isRunning ? Date.now() : null,
    };
    this.latencySum = 0;
    this.latencyCount = 0;
    this.messageKeyCooldowns.clear();
    this.scheduleEmit(true);
  }

  public start(): void {
    if (this.stats.isRunning) return;

    const ctx = this.getContext();
    if (this.settings.scopeMode === 'current-channel' && ctx.channelId) {
      this.settings.lockedChannelId = ctx.channelId;
      this.settings.lockedChannelLabel = ctx.channelName;
    }
    if (this.settings.scopeMode === 'current-guild' && ctx.guildId) {
      this.settings.lockedGuildId = ctx.guildId;
    }

    this.preExistingButtons = new WeakSet<HTMLElement>();
    if (this.settings.onlyNewButtons) {
      this.snapshotExistingButtons();
    }

    this.stats.isRunning = true;
    this.stats.startedAt = Date.now();
    this.stats.sessionClicks = 0;
    this.stats.stoppedReason = null;
    this.stats.activityLevel = 0.22;
    this.stats.tabThrottled = document.hidden && this.settings.engineMode === 'poll';

    this.setupLoops();
    this.startPulseDecay();
    logEngineEvent(
      'start',
      `${this.settings.presetId} • ${this.settings.engineMode} • cooldown ${this.settings.cooldownMs}ms • autoStop=${this.settings.autoStopEnabled}`,
    );

    if (this.settings.soundEnabled) {
      this.playSoundWithFallback('start');
    }

    // Immediate initial sweep if user allows clicking existing visible buttons
    if (!this.settings.onlyNewButtons) {
      this.sweepContainer(this.getScopedContainer(), performance.now(), true);
    }

    this.scheduleEmit(true);
  }

  public stop(reason?: string): void {
    const wasRunning = this.stats.isRunning;
    this.stats.isRunning = false;
    this.stats.activityLevel = 0;
    this.silenceAlarm(false);
    if (reason) {
      this.stats.stoppedReason = reason;
    }
    this.teardownLoops();
    if (wasRunning) {
      logEngineEvent('stop', reason || 'Stopped');
    }
    this.scheduleEmit(true);
  }

  public destroy(): void {
    this.stats.isRunning = false;
    this.stats.activityLevel = 0;
    if (this.alarmTimer !== null) {
      clearInterval(this.alarmTimer);
      this.alarmTimer = null;
    }
    this.stats.alarmActive = false;
    this.teardownLoops();
  }

  public silenceAlarm(emit = true): void {
    if (this.alarmTimer !== null) {
      clearInterval(this.alarmTimer);
      this.alarmTimer = null;
    }
    this.stats.alarmActive = false;
    if (emit) this.scheduleEmit(true);
  }

  public recordAlertResult(ok: boolean, message: string, channelName?: string): void {
    const ctx = this.getContext();
    const entry: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      label: ok ? 'Alert sent' : 'Alert failed',
      channelName: channelName || ctx.channelName || 'Web3Forms',
      channelId: ctx.channelId,
      guildId: ctx.guildId,
      latencyMs: 0,
      engineMode: this.settings.engineMode,
      status: ok ? 'alert-sent' : 'alert-error',
      reason: message,
    };
    this.pushLog(entry);
    logEngineEvent(ok ? 'click' : 'stop', `${entry.label}: ${message}`);
    this.scheduleEmit(true, entry);
  }

  private playSoundWithFallback(variant: 'join' | 'dry' | 'start'): void {
    const played = playChime(this.settings.soundVolume, variant, this.settings.soundPack);
    if (!played) {
      this.callbacks.onPlaySoundFallback({
        soundVolume: this.settings.soundVolume,
        variant,
        soundPack: this.settings.soundPack,
      });
    }
  }

  private triggerSoundAlert(): void {
    if (!this.settings.soundEnabled) return;
    const now = Date.now();
    const repeatMs = Math.max(500, Math.round(this.settings.alarmIntervalSec * 1000));
    if (now - this.lastSoundAt >= Math.min(450, repeatMs * 0.7)) {
      this.lastSoundAt = now;
      this.playSoundWithFallback('join');
    }

    if (this.settings.alarmRepeatEnabled && this.alarmTimer === null) {
      this.stats.alarmActive = true;
      this.alarmTimer = window.setInterval(() => {
        if (!this.settings.soundEnabled || !this.settings.alarmRepeatEnabled) {
          this.silenceAlarm(true);
          return;
        }
        this.lastSoundAt = Date.now();
        this.playSoundWithFallback('join');
      }, repeatMs);
    }
  }

  public scanNow(): { matches: number; labels: string[] } {
    const startTs = performance.now();
    const container = this.getScopedContainer();
    const buttons = container.querySelectorAll<HTMLElement>(CLICKABLE_SELECTOR);
    const labels: string[] = [];
    const ctx = this.getContext();

    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      if (!this.isElementEligible(btn)) continue;
      const text = this.readButtonLabel(btn);
      if (!text) continue;
      if (this.matcher.match(text) && !this.matcher.isExcluded(text)) {
        labels.push(text);
        this.highlightElement(btn, '#4E46DC');
        const latencyMs = Math.max(0.01, performance.now() - startTs);
        this.pushLog({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
          label: text,
          channelName: ctx.channelName || 'Discord',
          channelId: ctx.channelId,
          guildId: ctx.guildId,
          latencyMs,
          engineMode: this.settings.engineMode,
          status: 'matched-dry',
          reason: 'Manual scan',
        });
      }
    }

    this.stats.totalScans += 1;
    this.bumpPulse(0.65);
    this.scheduleEmit(true);
    return { matches: labels.length, labels };
  }

  private setupLoops(): void {
    this.attachScopedObserver();

    if (this.settings.engineMode === 'observer' || this.settings.engineMode === 'hybrid') {
      this.rootObserver = new MutationObserver(() => {
        if (location.href !== this.lastUrl) {
          this.handleRouteChange();
        } else if (!this.observedTarget || !this.observedTarget.isConnected) {
          this.attachScopedObserver();
        }
      });
      const mount = document.getElementById('app-mount') || document.body;
      this.rootObserver.observe(mount, { childList: true, subtree: false });
    }

    if (this.settings.engineMode === 'hybrid') {
      const loop = () => {
        if (!this.stats.isRunning) return;
        const ts = performance.now();
        this.sweepContainer(this.getScopedContainer(), ts, false);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    if (this.settings.engineMode === 'poll') {
      const interval = Math.max(0, this.settings.pollIntervalMs);
      this.lastPollTick = performance.now();
      this.pollTimer = window.setInterval(() => {
        if (!this.stats.isRunning) return;
        const now = performance.now();
        const delta = now - this.lastPollTick;
        this.lastPollTick = now;
        this.stats.tabThrottled = document.hidden && delta > Math.max(180, interval * 4 + 120);
        this.sweepContainer(this.getScopedContainer(), now, false);
      }, interval);
    }

    this.urlTimer = window.setInterval(() => {
      if (!this.stats.isRunning) return;
      if (location.href !== this.lastUrl) {
        this.handleRouteChange();
      } else if (
        (this.settings.engineMode === 'observer' || this.settings.engineMode === 'hybrid') &&
        (!this.observedTarget || !this.observedTarget.isConnected)
      ) {
        this.attachScopedObserver();
      }
    }, 450);
  }

  private teardownLoops(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.rootObserver) {
      this.rootObserver.disconnect();
      this.rootObserver = null;
    }
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.urlTimer !== null) {
      clearInterval(this.urlTimer);
      this.urlTimer = null;
    }
    if (this.pulseDecayTimer !== null) {
      clearInterval(this.pulseDecayTimer);
      this.pulseDecayTimer = null;
    }
    this.observedTarget = null;
  }

  private startPulseDecay(): void {
    if (this.pulseDecayTimer !== null) clearInterval(this.pulseDecayTimer);
    this.pulseDecayTimer = window.setInterval(() => {
      if (!this.stats.isRunning) return;
      const base = 0.14;
      if (this.stats.activityLevel > base) {
        this.stats.activityLevel = Math.max(base, this.stats.activityLevel * 0.72);
        this.scheduleEmit(false);
      }
    }, 240);
  }

  private handleRouteChange(): void {
    this.lastUrl = location.href;
    if (this.stats.isRunning && this.settings.onlyNewButtons) {
      // Snapshot buttons already present in the new channel so we don't fire on old history.
      window.setTimeout(() => {
        if (this.stats.isRunning) {
          this.attachScopedObserver();
          this.snapshotExistingButtons();
        }
      }, 120);
    } else if (this.stats.isRunning) {
      this.attachScopedObserver();
    }
    this.scheduleEmit(true);
  }

  private attachScopedObserver(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    const target = this.getScopedContainer();
    this.observedTarget = target;

    this.observer = new MutationObserver((mutations) => {
      if (!this.stats.isRunning) return;
      const detectedAt = performance.now();
      this.stats.totalScans += 1;
      this.bumpPulse(0.45);

      const ctx = this.getContext();
      if (!isChannelAllowed(this.settings, ctx.guildId, ctx.channelId)) {
        this.scheduleEmit(false);
        return;
      }

      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'childList') {
          const added = m.addedNodes;
          for (let j = 0; j < added.length; j++) {
            const node = added[j];
            if (node.nodeType !== Node.ELEMENT_NODE) continue;
            const el = node as HTMLElement;
            if (this.matchesClickable(el)) {
              if (this.inspectCandidate(el, detectedAt, ctx)) return;
            }
            const nested = el.querySelectorAll<HTMLElement>(CLICKABLE_SELECTOR);
            for (let k = 0; k < nested.length; k++) {
              if (this.inspectCandidate(nested[k], detectedAt, ctx)) return;
            }
          }
        } else if (m.type === 'attributes' && m.target.nodeType === Node.ELEMENT_NODE) {
          const el = m.target as HTMLElement;
          if (this.matchesClickable(el)) {
            if (this.inspectCandidate(el, detectedAt, ctx)) return;
          }
        }
      }
      this.scheduleEmit(false);
    });

    this.observer.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'aria-disabled'],
    });
  }

  private sweepContainer(container: HTMLElement, detectedAt: number, forceEmit: boolean): void {
    this.stats.totalScans += 1;
    const ctx = this.getContext();
    if (!isChannelAllowed(this.settings, ctx.guildId, ctx.channelId)) {
      if (forceEmit) this.scheduleEmit(false);
      return;
    }

    // Classic Script (1:1) matches original: querySelectorAll('button') exact textContent match across document.
    const root = this.settings.presetId === 'classic-script' ? document : container;
    const selector = this.settings.presetId === 'classic-script' ? 'button' : CLICKABLE_SELECTOR;
    const buttons = root.querySelectorAll<HTMLElement>(selector);
    for (let i = 0; i < buttons.length; i++) {
      if (this.inspectCandidate(buttons[i], detectedAt, ctx)) return;
    }
    if (forceEmit) this.scheduleEmit(false);
  }

  private snapshotExistingButtons(): void {
    const container = this.getScopedContainer();
    const buttons = container.querySelectorAll<HTMLElement>(CLICKABLE_SELECTOR);
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      const text = this.readButtonLabel(btn);
      if (text && this.matcher.match(text)) {
        this.preExistingButtons.add(btn);
      }
    }
  }

  private inspectCandidate(el: HTMLElement, detectedAt: number, ctx: DiscordContextInfo): boolean {
    if (!this.isElementEligible(el)) return false;
    if (this.settings.onlyNewButtons && this.preExistingButtons.has(el)) return false;

    const label = this.readButtonLabel(el);
    if (!label) return false;
    if (!this.matcher.match(label)) return false;

    if (this.matcher.isExcluded(label)) {
      this.logThrottledSkip(el, label, ctx, 'skipped-exclude', 'Blocked by exclude keyword');
      return false;
    }

    if (this.inFlightClick) return false;
    const nowMs = Date.now();
    if (this.settings.cooldownMs > 0) {
      const lastNodeClick = this.nodeCooldowns.get(el) ?? 0;
      if (nowMs - lastNodeClick < this.settings.cooldownMs) {
        this.logThrottledSkip(el, label, ctx, 'skipped-cooldown', 'Inside cooldown window');
        return false;
      }

      const msgKey = this.buildMessageKey(el, label);
      if (msgKey) {
        const lastKeyClick = this.messageKeyCooldowns.get(msgKey) ?? 0;
        if (nowMs - lastKeyClick < this.settings.cooldownMs) {
          return false;
        }
        this.messageKeyCooldowns.set(msgKey, nowMs);
        if (this.messageKeyCooldowns.size > 120) {
          const oldest = this.messageKeyCooldowns.keys().next().value;
          if (oldest) this.messageKeyCooldowns.delete(oldest);
        }
      }
      this.nodeCooldowns.set(el, nowMs);
    }

    const latencyMs = Math.max(0.01, performance.now() - detectedAt);

    if (this.settings.dryRun) {
      this.highlightElement(el, '#4E46DC');
      if (this.settings.soundEnabled) {
        this.playSoundWithFallback('dry');
      }
      const entry: LogEntry = {
        id: `${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowMs,
        label,
        channelName: ctx.channelName || 'Discord',
        channelId: ctx.channelId,
        guildId: ctx.guildId,
        latencyMs,
        engineMode: this.settings.engineMode,
        status: 'matched-dry',
        reason: 'Dry-run match',
      };
      this.stats.lastMatchLabel = label;
      this.stats.lastLatencyMs = latencyMs;
      this.bumpPulse(0.9);
      this.pushLog(entry);
      this.scheduleEmit(true, entry);
      return false;
    }

    this.inFlightClick = true;
    try {
      this.triggerClick(el);
    } finally {
      this.inFlightClick = false;
    }
    this.highlightElement(el, '#1F7F77');

    this.stats.totalClicks += 1;
    this.stats.sessionClicks += 1;
    this.stats.lastMatchLabel = label;
    this.stats.lastLatencyMs = latencyMs;
    this.stats.lastClickAt = nowMs;
    this.latencySum += latencyMs;
    this.latencyCount += 1;
    this.stats.avgLatencyMs = this.latencySum / this.latencyCount;
    this.stats.bestLatencyMs =
      this.stats.bestLatencyMs === null ? latencyMs : Math.min(this.stats.bestLatencyMs, latencyMs);
    this.bumpPulse(1);

    const entry: LogEntry = {
      id: `${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: nowMs,
      label,
      channelName: ctx.channelName || 'Discord',
      channelId: ctx.channelId,
      guildId: ctx.guildId,
      latencyMs,
      engineMode: this.settings.engineMode,
      status: 'clicked',
    };
    this.pushLog(entry);
    logEngineEvent(
      'click',
      `"${label}" in ${ctx.channelName || 'Discord'} (${latencyMs < 1 ? latencyMs.toFixed(2) : latencyMs.toFixed(1)} ms) #${this.stats.sessionClicks}`,
    );

    if (this.settings.soundEnabled) {
      this.triggerSoundAlert();
    }
    if (this.settings.notificationsEnabled) {
      this.callbacks.onNotify({
        title: `Clicked "${label}"`,
        message: `${ctx.channelName || 'Discord'} · ${latencyMs < 1 ? latencyMs.toFixed(2) : latencyMs.toFixed(1)} ms reaction`,
        label,
        latencyMs,
        channelName: ctx.channelName || 'Discord',
      });
    }
    if (
      (this.settings.emailAlertEnabled && this.settings.web3FormsKey.trim()) ||
      this.settings.discordWebhookUrl.trim()
    ) {
      this.callbacks.onEmailAlert({
        label,
        channelName: ctx.channelName || 'Discord',
        latencyMs,
        engineMode: this.settings.engineMode,
      });
    }

    if (this.settings.autoStopEnabled && this.stats.sessionClicks >= this.settings.maxClicks) {
      this.stop(`Auto-stopped after ${this.stats.sessionClicks} click${this.stats.sessionClicks === 1 ? '' : 's'}`);
      return true;
    }

    this.scheduleEmit(true, entry);
    return false;
  }

  private triggerClick(el: HTMLElement): void {
    if (this.settings.useSyntheticEvents) {
      const rect = el.getBoundingClientRect();
      const clientX = rect.left + rect.width / 2;
      const clientY = rect.top + rect.height / 2;
      const init: PointerEventInit = {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX,
        clientY,
        button: 0,
      };
      try {
        el.focus({ preventScroll: true });
      } catch {
        // ignore focus restrictions
      }
      el.dispatchEvent(new PointerEvent('pointerdown', init));
      el.dispatchEvent(new MouseEvent('mousedown', init));
      el.dispatchEvent(new PointerEvent('pointerup', init));
      el.dispatchEvent(new MouseEvent('mouseup', init));
    }
    el.click();
  }

  private matchesClickable(el: HTMLElement): boolean {
    if (el.tagName === 'BUTTON') return true;
    return el.getAttribute('role') === 'button';
  }

  private isElementEligible(el: HTMLElement): boolean {
    if (!el.isConnected) return false;
    if ((el as HTMLButtonElement).disabled) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    if (el.closest('nav')) return false;
    if (el.offsetParent === null && el.getClientRects().length === 0) return false;
    return true;
  }

  private readButtonLabel(el: HTMLElement): string {
    if (this.settings.presetId === 'classic-script') {
      return el.textContent || '';
    }
    const text = normalizeButtonText(el.textContent || '');
    if (text) return text;
    return normalizeButtonText(el.getAttribute('aria-label') || '');
  }

  private buildMessageKey(el: HTMLElement, label: string): string | null {
    const messageEl = el.closest<HTMLElement>('[id^="chat-messages-"]');
    if (!messageEl?.id) return null;
    return `${messageEl.id}::${label.toLowerCase()}`;
  }

  private getScopedContainer(): HTMLElement {
    const messagesList = document.querySelector<HTMLElement>('main [data-list-id="chat-messages"]');
    if (messagesList) return messagesList;
    const main = document.querySelector<HTMLElement>('main');
    if (main) return main;
    return document.getElementById('app-mount') || document.body;
  }

  private extractChannelName(): string | null {
    const heading = document.querySelector<HTMLElement>('main header h1, main header h2, [class*="title__"] h1');
    const cleanHeading = heading ? normalizeButtonText(heading.textContent || '') : '';
    if (cleanHeading) {
      return cleanHeading.startsWith('#') ? cleanHeading : `#${cleanHeading}`;
    }
    const rawTitle = document.title || '';
    const match = rawTitle.match(/^Discord\s*\|\s*(.+?)\s*\|/i);
    if (match?.[1]) return match[1].trim();
    return null;
  }

  private logThrottledSkip(
    el: HTMLElement,
    label: string,
    ctx: DiscordContextInfo,
    status: 'skipped-cooldown' | 'skipped-exclude',
    reason: string,
  ): void {
    const now = Date.now();
    const prev = this.skipLogCooldowns.get(el) ?? 0;
    if (now - prev < 5000) return;
    this.skipLogCooldowns.set(el, now);
    this.pushLog({
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now,
      label,
      channelName: ctx.channelName || 'Discord',
      channelId: ctx.channelId,
      guildId: ctx.guildId,
      latencyMs: 0,
      engineMode: this.settings.engineMode,
      status,
      reason,
    });
  }

  private pushLog(entry: LogEntry): void {
    this.logs = [entry, ...this.logs].slice(0, MAX_LOGS);
  }

  private highlightElement(el: HTMLElement, color: string): void {
    const prevOutline = el.style.outline;
    const prevOffset = el.style.outlineOffset;
    const prevTransition = el.style.transition;
    el.style.transition = 'outline-color 220ms ease';
    el.style.outline = `3px solid ${color}`;
    el.style.outlineOffset = '2px';
    window.setTimeout(() => {
      el.style.outline = prevOutline;
      el.style.outlineOffset = prevOffset;
      el.style.transition = prevTransition;
    }, 1400);
  }

  private bumpPulse(level: number): void {
    this.stats.lastPulseAt = Date.now();
    this.stats.activityLevel = Math.max(this.stats.activityLevel, level);
  }

  private scheduleEmit(immediate: boolean, latestLog?: LogEntry): void {
    const now = Date.now();
    if (immediate || now - this.lastEmitAt > 220) {
      this.lastEmitAt = now;
      this.callbacks.onStateChange(this.getStats(), this.getContext(), latestLog);
      return;
    }
    if (this.emitQueued) return;
    this.emitQueued = true;
    window.setTimeout(() => {
      this.emitQueued = false;
      this.lastEmitAt = Date.now();
      this.callbacks.onStateChange(this.getStats(), this.getContext());
    }, 220);
  }
}
