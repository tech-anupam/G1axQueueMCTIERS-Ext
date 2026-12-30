import { ENGINE_META, EXTENSION_NAME } from '../shared/defaults';
import { formatLatency } from '../shared/matcher';
import type { DiscordContextInfo, OverlayPosition, QueueSettings, RuntimeStats } from '../shared/types';

export interface OverlayCallbacks {
  onToggleRun: () => void;
  onScanNow: () => void;
  onToggleCollapsed: (collapsed: boolean) => void;
  onHideOverlay: () => void;
}

const HOST_ID = 'g1ax-queue-overlay-host';
const FONT_STYLE_ID = 'g1ax-queue-fontfaces';

function ensureFontsInjected(): void {
  if (document.getElementById(FONT_STYLE_ID)) return;
  let figtreeUrl = '';
  let monoUrl = '';
  try {
    if (!chrome.runtime?.id) return;
    figtreeUrl = chrome.runtime.getURL('fonts/figtree-latin-wght-normal.woff2');
    monoUrl = chrome.runtime.getURL('fonts/jetbrains-mono-latin-wght-normal.woff2');
  } catch {
    return;
  }
  const style = document.createElement('style');
  style.id = FONT_STYLE_ID;
  style.textContent = `
    @font-face {
      font-family: 'G1axFigtree';
      src: url('${figtreeUrl}') format('woff2');
      font-weight: 300 900;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: 'G1axMono';
      src: url('${monoUrl}') format('woff2');
      font-weight: 400 700;
      font-style: normal;
      font-display: swap;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

const OVERLAY_CSS = `
  :host {
    all: initial;
    position: fixed;
    z-index: 2147483640;
    font-family: 'G1axFigtree', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: #1A1B20;
    -webkit-font-smoothing: antialiased;
    user-select: none;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  .card {
    width: 244px;
    background: #ECECED;
    border: 1px solid rgba(26, 27, 32, 0.12);
    border-radius: 22px;
    padding: 10px;
    box-shadow: 0 14px 36px rgba(15, 16, 24, 0.22), 0 3px 8px rgba(15, 16, 24, 0.1);
    display: flex;
    flex-direction: column;
    gap: 7px;
    transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
  }

  .pill-compact {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #ECECED;
    border: 1px solid rgba(26, 27, 32, 0.12);
    border-radius: 999px;
    padding: 6px 8px 6px 10px;
    box-shadow: 0 10px 26px rgba(15, 16, 24, 0.2), 0 2px 6px rgba(15, 16, 24, 0.1);
    cursor: grab;
  }

  .pill-compact:active {
    cursor: grabbing;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1px 2px 1px 4px;
    cursor: grab;
  }

  .header:active {
    cursor: grabbing;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

  .brand-name {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #1A1B20;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .icon-actions {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .ghost-btn {
    width: 24px;
    height: 24px;
    border-radius: 999px;
    border: none;
    background: transparent;
    color: #4E505B;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 140ms ease, color 140ms ease;
  }

  .ghost-btn:hover {
    background: #DEDEE2;
    color: #1A1B20;
  }

  .status-shell {
    position: relative;
    background: #DEDEE2;
    border-radius: 14px;
    padding: 8px 10px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .status-left {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    position: relative;
    z-index: 1;
  }

  .target-label {
    font-size: 12px;
    font-weight: 600;
    color: #1A1B20;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sub-meta {
    font-size: 10.5px;
    color: #4E505B;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .badge {
    position: relative;
    z-index: 1;
    border-radius: 999px;
    padding: 3px 8px;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.01em;
    color: #FFFFFF;
    background: #6E717C;
    flex-shrink: 0;
  }

  .badge.on {
    background: #1F7F77;
  }

  .badge.dry {
    background: #4E46DC;
  }

  .activity-bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 4px;
    background: rgba(78, 70, 220, 0.14);
    overflow: hidden;
  }

  .activity-fill {
    height: 100%;
    width: 0%;
    background: #7A73E8;
    border-radius: 999px;
    transition: width 200ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .metrics {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 4px;
    font-family: 'G1axMono', ui-monospace, monospace;
    font-size: 10.5px;
    color: #4E505B;
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .cta {
    flex: 1;
    height: 34px;
    border: none;
    border-radius: 999px;
    background: #C84B2F;
    color: #FFFFFF;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    transition: background 150ms ease, transform 120ms ease;
  }

  .cta:hover {
    background: #B54026;
  }

  .cta:active {
    transform: scale(0.985);
  }

  .cta.running {
    background: #1D1F26;
  }

  .cta.running:hover {
    background: #2C2F39;
  }

  .scan-btn {
    width: 34px;
    height: 34px;
    border-radius: 999px;
    border: none;
    background: #DEDEE2;
    color: #1A1B20;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 140ms ease;
  }

  .scan-btn:hover {
    background: #D0D0D7;
  }

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #6E717C;
    flex-shrink: 0;
  }

  .dot.on {
    background: #1F7F77;
  }

  .dot.coral {
    background: #E06A4E;
  }

  .compact-btn {
    height: 26px;
    padding: 0 10px;
    border-radius: 999px;
    border: none;
    background: #C84B2F;
    color: #FFFFFF;
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .compact-btn.running {
    background: #1D1F26;
  }

  .compact-text {
    font-size: 12px;
    font-weight: 600;
    color: #1A1B20;
    white-space: nowrap;
  }

  .compact-lat {
    font-family: 'G1axMono', ui-monospace, monospace;
    font-size: 10.5px;
    color: #4E505B;
    font-variant-numeric: tabular-nums;
  }

  .hidden {
    display: none !important;
  }

  button:focus-visible {
    outline: 2px solid #4E46DC;
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .card, .activity-fill, .cta, .ghost-btn, .scan-btn {
      transition: none !important;
    }
  }
`;

const SUNBURST_SVG = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <g stroke="#4E46DC" stroke-width="2.1" stroke-linecap="round">
      <line x1="12" y1="2.5" x2="12" y2="7.2" />
      <line x1="12" y1="16.8" x2="12" y2="21.5" />
      <line x1="2.5" y1="12" x2="7.2" y2="12" />
      <line x1="16.8" y1="12" x2="21.5" y2="12" />
      <line x1="5.3" y1="5.3" x2="8.6" y2="8.6" />
      <line x1="15.4" y1="15.4" x2="18.7" y2="18.7" />
      <line x1="18.7" y1="5.3" x2="15.4" y2="8.6" />
      <line x1="8.6" y1="15.4" x2="5.3" y2="18.7" />
    </g>
    <circle cx="12" cy="12" r="2.3" fill="#C84B2F" />
  </svg>
`;

export class FloatingOverlay {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private callbacks: OverlayCallbacks;
  private customCoords: { left: number; top: number } | null = null;
  private dragging = false;
  private dragOffset = { x: 0, y: 0 };

  private cardEl!: HTMLElement;
  private compactEl!: HTMLElement;
  private targetLabelEl!: HTMLElement;
  private subMetaEl!: HTMLElement;
  private badgeEl!: HTMLElement;
  private activityFillEl!: HTMLElement;
  private clicksEl!: HTMLElement;
  private latencyEl!: HTMLElement;
  private ctaBtn!: HTMLButtonElement;
  private compactTextEl!: HTMLElement;
  private compactDotEl!: HTMLElement;
  private compactBtn!: HTMLButtonElement;

  constructor(callbacks: OverlayCallbacks) {
    this.callbacks = callbacks;
  }

  private ensureMounted(): void {
    if (this.host && this.host.isConnected) return;
    ensureFontsInjected();

    const host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-g1ax-overlay', 'true');
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = OVERLAY_CSS;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="card" id="g1ax-card" role="region" aria-label="${EXTENSION_NAME} floating controller">
        <div class="header" id="g1ax-drag-full" title="Drag to reposition">
          <div class="brand">
            ${SUNBURST_SVG}
            <span class="brand-name">G1axQueue</span>
          </div>
          <div class="icon-actions">
            <button class="ghost-btn" id="g1ax-collapse" title="Collapse pill" aria-label="Collapse overlay">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>
            </button>
            <button class="ghost-btn" id="g1ax-hide" title="Hide overlay (re-enable in popup)" aria-label="Hide overlay">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
        <div class="status-shell">
          <div class="status-left">
            <div class="target-label" id="g1ax-target">Join Queue</div>
            <div class="sub-meta" id="g1ax-meta">Instant Observer</div>
          </div>
          <span class="badge" id="g1ax-badge">Off</span>
          <div class="activity-bar"><div class="activity-fill" id="g1ax-activity"></div></div>
        </div>
        <div class="metrics">
          <span id="g1ax-clicks">0 clicks</span>
          <span id="g1ax-latency">—</span>
        </div>
        <div class="actions">
          <button class="cta" id="g1ax-cta">Start Watching</button>
          <button class="scan-btn" id="g1ax-scan" title="Dry-run scan now" aria-label="Scan channel now">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/></svg>
          </button>
        </div>
      </div>

      <div class="pill-compact hidden" id="g1ax-compact" role="region" aria-label="${EXTENSION_NAME} compact pill">
        <span class="dot" id="g1ax-compact-dot"></span>
        <span class="compact-text" id="g1ax-compact-text">G1ax</span>
        <button class="compact-btn" id="g1ax-compact-cta">Start</button>
        <button class="ghost-btn" id="g1ax-expand" title="Expand overlay" aria-label="Expand overlay">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
        </button>
      </div>
    `;

    shadow.appendChild(style);
    shadow.appendChild(wrapper);
    document.documentElement.appendChild(host);

    this.host = host;
    this.shadow = shadow;
    this.cardEl = shadow.getElementById('g1ax-card') as HTMLElement;
    this.compactEl = shadow.getElementById('g1ax-compact') as HTMLElement;
    this.targetLabelEl = shadow.getElementById('g1ax-target') as HTMLElement;
    this.subMetaEl = shadow.getElementById('g1ax-meta') as HTMLElement;
    this.badgeEl = shadow.getElementById('g1ax-badge') as HTMLElement;
    this.activityFillEl = shadow.getElementById('g1ax-activity') as HTMLElement;
    this.clicksEl = shadow.getElementById('g1ax-clicks') as HTMLElement;
    this.latencyEl = shadow.getElementById('g1ax-latency') as HTMLElement;
    this.ctaBtn = shadow.getElementById('g1ax-cta') as HTMLButtonElement;
    this.compactTextEl = shadow.getElementById('g1ax-compact-text') as HTMLElement;
    this.compactDotEl = shadow.getElementById('g1ax-compact-dot') as HTMLElement;
    this.compactBtn = shadow.getElementById('g1ax-compact-cta') as HTMLButtonElement;

    this.ctaBtn.addEventListener('click', () => this.callbacks.onToggleRun());
    this.compactBtn.addEventListener('click', () => this.callbacks.onToggleRun());
    shadow.getElementById('g1ax-scan')?.addEventListener('click', () => this.callbacks.onScanNow());
    shadow.getElementById('g1ax-collapse')?.addEventListener('click', () => this.callbacks.onToggleCollapsed(true));
    shadow.getElementById('g1ax-expand')?.addEventListener('click', () => this.callbacks.onToggleCollapsed(false));
    shadow.getElementById('g1ax-hide')?.addEventListener('click', () => this.callbacks.onHideOverlay());

    this.setupDrag(shadow.getElementById('g1ax-drag-full') as HTMLElement);
    this.setupDrag(this.compactEl);
  }

  private setupDrag(handle: HTMLElement): void {
    handle.addEventListener('pointerdown', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('button')) return;
      if (!this.host) return;
      const rect = this.host.getBoundingClientRect();
      this.dragging = true;
      this.dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener('pointermove', (e) => {
      if (!this.dragging || !this.host) return;
      const maxLeft = Math.max(8, window.innerWidth - this.host.offsetWidth - 8);
      const maxTop = Math.max(8, window.innerHeight - this.host.offsetHeight - 8);
      const left = Math.max(8, Math.min(maxLeft, e.clientX - this.dragOffset.x));
      const top = Math.max(8, Math.min(maxTop, e.clientY - this.dragOffset.y));
      this.customCoords = { left, top };
      this.host.style.left = `${left}px`;
      this.host.style.top = `${top}px`;
      this.host.style.right = 'auto';
      this.host.style.bottom = 'auto';
    });

    const stopDrag = () => {
      this.dragging = false;
    };
    handle.addEventListener('pointerup', stopDrag);
    handle.addEventListener('pointercancel', stopDrag);
  }

  private applyPosition(position: OverlayPosition): void {
    if (!this.host || this.customCoords) return;
    const gap = '18px';
    this.host.style.top = position.startsWith('top') ? gap : 'auto';
    this.host.style.bottom = position.startsWith('bottom') ? gap : 'auto';
    this.host.style.left = position.endsWith('left') ? gap : 'auto';
    this.host.style.right = position.endsWith('right') ? gap : 'auto';
  }

  public render(settings: QueueSettings, stats: RuntimeStats, context: DiscordContextInfo): void {
    if (!settings.overlayEnabled) {
      this.destroy();
      return;
    }

    this.ensureMounted();
    this.applyPosition(settings.overlayPosition);

    this.cardEl.classList.toggle('hidden', settings.overlayCollapsed);
    this.compactEl.classList.toggle('hidden', !settings.overlayCollapsed);

    const primaryTarget = settings.targetLabels[0] || 'Join Queue';
    const extraCount = settings.targetLabels.length > 1 ? ` +${settings.targetLabels.length - 1}` : '';
    this.targetLabelEl.textContent = `${primaryTarget}${extraCount}`;

    const scopeText =
      settings.scopeMode === 'current-channel'
        ? context.channelName || 'Channel locked'
        : settings.scopeMode === 'current-guild'
          ? 'Current server'
          : settings.scopeMode === 'custom-channels'
            ? `${settings.customChannelIds.length} channel IDs`
            : 'All channels';
    this.subMetaEl.textContent = `${ENGINE_META[settings.engineMode].short} · ${scopeText}`;

    if (stats.isRunning) {
      this.badgeEl.textContent = settings.dryRun ? 'Dry' : 'On';
      this.badgeEl.className = settings.dryRun ? 'badge dry' : 'badge on';
      this.ctaBtn.textContent = 'Stop Watching';
      this.ctaBtn.className = 'cta running';
      this.compactBtn.textContent = 'Stop';
      this.compactBtn.className = 'compact-btn running';
      this.compactDotEl.className = 'dot on';
      this.compactTextEl.textContent =
        stats.sessionClicks > 0 ? `${stats.sessionClicks} hit · ${formatLatency(stats.lastLatencyMs)}` : 'Watching';
    } else {
      this.badgeEl.textContent = 'Off';
      this.badgeEl.className = 'badge';
      this.ctaBtn.textContent = settings.dryRun ? 'Start Dry-Run' : 'Start Watching';
      this.ctaBtn.className = 'cta';
      this.compactBtn.textContent = 'Start';
      this.compactBtn.className = 'compact-btn';
      this.compactDotEl.className = 'dot';
      this.compactTextEl.textContent = 'G1axQueue';
    }

    const levelPct = stats.isRunning ? Math.round(Math.max(0.1, Math.min(1, stats.activityLevel)) * 100) : 0;
    this.activityFillEl.style.width = `${levelPct}%`;
    this.clicksEl.textContent = `${stats.sessionClicks} click${stats.sessionClicks === 1 ? '' : 's'}`;
    this.latencyEl.textContent = formatLatency(stats.lastLatencyMs);
  }

  public destroy(): void {
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.shadow = null;
    }
  }
}
