import {
  DEFAULT_SETTINGS,
  INITIAL_STATS,
  sanitizeSettings,
  STORAGE_KEYS,
} from '../shared/defaults';
import { logBrandBanner } from '../shared/banner';
import { playChime } from '../shared/sound';
import type { DiscordContextInfo, ExtensionMessage, LogEntry, QueueSettings, RuntimeStats } from '../shared/types';
import { QueueEngine } from './engine';
import { FloatingOverlay } from './overlay';

declare global {
  interface Window {
    __g1axQueueExtLoaded?: boolean;
  }
}

if (!window.__g1axQueueExtLoaded) {
  window.__g1axQueueExtLoaded = true;
  void bootstrap();
}

async function bootstrap(): Promise<void> {
  logBrandBanner('Discord Content Script', 'Hotkey: Alt+Shift+Q');
  const stored = await chrome.storage.local.get([STORAGE_KEYS.settings, STORAGE_KEYS.stats, STORAGE_KEYS.logs]);
  const rawSettings = stored[STORAGE_KEYS.settings] as Partial<QueueSettings> | undefined;
  let settings: QueueSettings = sanitizeSettings(rawSettings || DEFAULT_SETTINGS);
  const rawStats = stored[STORAGE_KEYS.stats] as Partial<RuntimeStats> | undefined;
  const previousStats: RuntimeStats = { ...INITIAL_STATS, ...(rawStats || {}) };
  const rawLogs = stored[STORAGE_KEYS.logs];
  const initialLogs: LogEntry[] = Array.isArray(rawLogs) ? (rawLogs as LogEntry[]) : [];

  let overlay!: FloatingOverlay;
  let lastToggleAt = 0;
  let autoResumeTimer: number | null = null;

  const persistState = (stats: RuntimeStats, logs: LogEntry[]) => {
    chrome.storage.local
      .set({
        [STORAGE_KEYS.stats]: stats,
        [STORAGE_KEYS.logs]: logs,
      })
      .catch(() => {});
  };

  const persistSettings = (next: QueueSettings) => {
    settings = next;
    engine.updateSettings(next);
    overlay.render(settings, engine.getStats(), engine.getContext());
    chrome.storage.local.set({ [STORAGE_KEYS.settings]: next }).catch(() => {});
  };

  // Persist migrated v2 settings immediately if needed.
  if ((rawSettings?.schemaVersion ?? 1) < (settings.schemaVersion ?? 2)) {
    chrome.storage.local.set({ [STORAGE_KEYS.settings]: settings }).catch(() => {});
  }

  const broadcastState = (stats: RuntimeStats, context: DiscordContextInfo, latestLog?: LogEntry) => {
    chrome.runtime
      .sendMessage({
        type: 'G1AX_STATE_CHANGED',
        stats,
        context,
        latestLog,
      } satisfies ExtensionMessage)
      .catch(() => {});
    chrome.runtime
      .sendMessage({
        type: 'G1AX_BADGE_UPDATE',
        isRunning: stats.isRunning,
        clicks: stats.sessionClicks,
      } satisfies ExtensionMessage)
      .catch(() => {});
  };

  const engine = new QueueEngine(settings, previousStats, initialLogs, {
    onStateChange: (stats, context, latestLog) => {
      overlay.render(settings, stats, context);
      persistState(stats, engine.getLogs());
      broadcastState(stats, context, latestLog);
    },
    onNotify: (payload) => {
      chrome.runtime
        .sendMessage({
          type: 'G1AX_NOTIFY',
          ...payload,
        } satisfies ExtensionMessage)
        .catch(() => {});
    },
    onEmailAlert: (payload) => {
      chrome.runtime
        .sendMessage({
          type: 'G1AX_SEND_EMAIL_ALERT',
          ...payload,
        } satisfies ExtensionMessage)
        .then((res: { ok?: boolean; skipped?: boolean; message?: string; error?: string } | undefined) => {
          if (!res || res.skipped) return;
          engine.recordAlertResult(
            Boolean(res.ok),
            res.ok ? res.message || 'Alert delivered.' : res.error || 'Email alert failed.',
            payload.channelName,
          );
        })
        .catch(() => {
          engine.recordAlertResult(false, 'Could not reach background worker for email alert.', payload.channelName);
        });
    },
  });

  const handleToggleRun = () => {
    const now = Date.now();
    if (now - lastToggleAt < 250) return;
    lastToggleAt = now;
    if (autoResumeTimer !== null) {
      clearTimeout(autoResumeTimer);
      autoResumeTimer = null;
    }
    if (engine.getStats().isRunning) {
      engine.stop('Stopped by user');
    } else {
      engine.start();
    }
  };

  overlay = new FloatingOverlay({
    onToggleRun: handleToggleRun,
    onScanNow: () => {
      const res = engine.scanNow();
      if (settings.soundEnabled && res.matches > 0) {
        playChime(settings.soundVolume, 'dry', settings.soundPack);
      }
    },
    onToggleCollapsed: (collapsed) => {
      persistSettings({ ...settings, overlayCollapsed: collapsed });
    },
    onHideOverlay: () => {
      persistSettings({ ...settings, overlayEnabled: false });
    },
  });

  overlay.render(settings, engine.getStats(), engine.getContext());

  if (settings.autoResume && previousStats.isRunning) {
    autoResumeTimer = window.setTimeout(() => {
      autoResumeTimer = null;
      if (!engine.getStats().isRunning) {
        engine.start();
      }
    }, 650);
  }

  // In-page hotkey fallback (matches Alt+Shift+Q by default, debounced against chrome.commands)
  window.addEventListener('keydown', (e) => {
    if (!settings.hotkeyEnabled) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    ) {
      return;
    }
    if (e.altKey && e.shiftKey && (e.key === 'Q' || e.key === 'q')) {
      e.preventDefault();
      handleToggleRun();
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[STORAGE_KEYS.settings]?.newValue) {
      settings = sanitizeSettings(changes[STORAGE_KEYS.settings].newValue as Partial<QueueSettings>);
      engine.updateSettings(settings);
      overlay.render(settings, engine.getStats(), engine.getContext());
    }
  });

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    switch (message.type) {
      case 'G1AX_GET_STATE': {
        sendResponse({
          ok: true,
          settings,
          stats: engine.getStats(),
          logs: engine.getLogs(),
          context: engine.getContext(),
        });
        return false;
      }
      case 'G1AX_START': {
        if (message.settings) {
          persistSettings(sanitizeSettings({ ...settings, ...message.settings }));
        }
        engine.start();
        sendResponse({ ok: true, stats: engine.getStats(), context: engine.getContext() });
        return false;
      }
      case 'G1AX_STOP': {
        if (autoResumeTimer !== null) {
          clearTimeout(autoResumeTimer);
          autoResumeTimer = null;
        }
        engine.stop(message.reason || 'Stopped by user');
        sendResponse({ ok: true, stats: engine.getStats(), context: engine.getContext() });
        return false;
      }
      case 'G1AX_SILENCE_ALARM': {
        engine.silenceAlarm(true);
        sendResponse({ ok: true, stats: engine.getStats() });
        return false;
      }
      case 'G1AX_UPDATE_SETTINGS': {
        const next = sanitizeSettings({ ...settings, ...message.settings });
        persistSettings(next);
        sendResponse({ ok: true, settings: next, stats: engine.getStats(), context: engine.getContext() });
        return false;
      }
      case 'G1AX_SCAN_NOW': {
        const result = engine.scanNow();
        sendResponse({ ok: true, ...result, logs: engine.getLogs(), stats: engine.getStats() });
        return false;
      }
      case 'G1AX_CLEAR_LOGS': {
        engine.clearLogs();
        sendResponse({ ok: true, logs: [] });
        return false;
      }
      case 'G1AX_RESET_STATS': {
        engine.resetStats();
        sendResponse({ ok: true, stats: engine.getStats() });
        return false;
      }
      case 'G1AX_TEST_SOUND': {
        playChime(
          message.soundVolume ?? settings.soundVolume,
          'join',
          message.soundPack ?? settings.soundPack,
        );
        sendResponse({ ok: true });
        return false;
      }
      case 'G1AX_TOGGLE_REQUEST': {
        handleToggleRun();
        sendResponse({ ok: true, stats: engine.getStats() });
        return false;
      }
      case 'G1AX_SET_OVERLAY_COLLAPSED': {
        persistSettings({ ...settings, overlayCollapsed: message.collapsed });
        sendResponse({ ok: true });
        return false;
      }
      default:
        return false;
    }
  });
}
