import {
  DEFAULT_SETTINGS,
  INITIAL_STATS,
  sanitizeSettings,
  STORAGE_KEYS,
} from '../shared/defaults';
import { logBrandBanner } from '../shared/banner';
import { installAudioUnlockListeners, playChime, unlockAudio } from '../shared/sound';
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

function isContextValid(): boolean {
  try {
    return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

async function bootstrap(): Promise<void> {
  if (!isContextValid()) return;
  logBrandBanner('Discord Content Script', 'Hotkey: Alt+Shift+Q');
  const removeAudioUnlock = installAudioUnlockListeners();
  let stored: Record<string, unknown> = {};
  try {
    stored = await chrome.storage.local.get([STORAGE_KEYS.settings, STORAGE_KEYS.stats, STORAGE_KEYS.logs]);
  } catch {
    return;
  }
  const rawSettings = stored[STORAGE_KEYS.settings] as Partial<QueueSettings> | undefined;
  let settings: QueueSettings = sanitizeSettings(rawSettings || DEFAULT_SETTINGS);
  const rawStats = stored[STORAGE_KEYS.stats] as Partial<RuntimeStats> | undefined;
  const previousStats: RuntimeStats = { ...INITIAL_STATS, ...(rawStats || {}) };
  const rawLogs = stored[STORAGE_KEYS.logs];
  const initialLogs: LogEntry[] = Array.isArray(rawLogs) ? (rawLogs as LogEntry[]) : [];

  let overlay!: FloatingOverlay;
  let engine!: QueueEngine;
  let lastToggleAt = 0;
  let autoResumeTimer: number | null = null;
  let disposed = false;

  const disposeInvalidated = () => {
    if (disposed) return;
    disposed = true;
    if (autoResumeTimer !== null) {
      clearTimeout(autoResumeTimer);
      autoResumeTimer = null;
    }
    try {
      engine?.destroy();
    } catch {
      // ignore
    }
    try {
      overlay?.destroy();
    } catch {
      // ignore
    }
    window.removeEventListener('keydown', onKeydown);
    removeAudioUnlock();
    window.__g1axQueueExtLoaded = false;
  };

  const safeStorageSet = (data: Record<string, unknown>) => {
    if (disposed || !isContextValid()) {
      disposeInvalidated();
      return;
    }
    try {
      chrome.storage.local.set(data).catch(() => {});
    } catch {
      disposeInvalidated();
    }
  };

  const safeSendMessage = (
    msg: ExtensionMessage,
    onResult?: (res: { ok?: boolean; skipped?: boolean; message?: string; error?: string } | undefined) => void,
    onFailure?: () => void,
  ) => {
    if (disposed || !isContextValid()) {
      disposeInvalidated();
      return;
    }
    try {
      const promise = chrome.runtime.sendMessage(msg);
      if (onResult) {
        promise.then(onResult).catch(() => {
          if (!isContextValid()) disposeInvalidated();
          else onFailure?.();
        });
      } else {
        promise.catch(() => {
          if (!isContextValid()) disposeInvalidated();
        });
      }
    } catch {
      disposeInvalidated();
    }
  };

  const persistState = (stats: RuntimeStats, logs: LogEntry[]) => {
    safeStorageSet({
      [STORAGE_KEYS.stats]: stats,
      [STORAGE_KEYS.logs]: logs,
    });
  };

  const persistSettings = (next: QueueSettings) => {
    if (disposed || !isContextValid()) {
      disposeInvalidated();
      return;
    }
    settings = next;
    engine.updateSettings(next);
    overlay.render(settings, engine.getStats(), engine.getContext());
    safeStorageSet({ [STORAGE_KEYS.settings]: next });
  };

  // Persist migrated v2 settings immediately if needed.
  if ((rawSettings?.schemaVersion ?? 1) < (settings.schemaVersion ?? 2)) {
    safeStorageSet({ [STORAGE_KEYS.settings]: settings });
  }

  const broadcastState = (stats: RuntimeStats, context: DiscordContextInfo, latestLog?: LogEntry) => {
    safeSendMessage({
      type: 'G1AX_STATE_CHANGED',
      stats,
      context,
      latestLog,
    } satisfies ExtensionMessage);
    safeSendMessage({
      type: 'G1AX_BADGE_UPDATE',
      isRunning: stats.isRunning,
      clicks: stats.sessionClicks,
    } satisfies ExtensionMessage);
  };

  engine = new QueueEngine(settings, previousStats, initialLogs, {
    onStateChange: (stats, context, latestLog) => {
      if (disposed || !isContextValid()) {
        disposeInvalidated();
        return;
      }
      overlay.render(settings, stats, context);
      persistState(stats, engine.getLogs());
      broadcastState(stats, context, latestLog);
    },
    onNotify: (payload) => {
      safeSendMessage({
        type: 'G1AX_NOTIFY',
        ...payload,
      } satisfies ExtensionMessage);
    },
    onPlaySoundFallback: (payload) => {
      safeSendMessage({
        type: 'G1AX_PLAY_SOUND',
        ...payload,
      } satisfies ExtensionMessage);
    },
    onEmailAlert: (payload) => {
      safeSendMessage(
        {
          type: 'G1AX_SEND_EMAIL_ALERT',
          ...payload,
        } satisfies ExtensionMessage,
        (res) => {
          if (disposed || !res || res.skipped) return;
          engine.recordAlertResult(
            Boolean(res.ok),
            res.ok ? res.message || 'Alert delivered.' : res.error || 'Email alert failed.',
            payload.channelName,
          );
        },
        () => {
          if (disposed) return;
          engine.recordAlertResult(false, 'Could not reach background worker for email alert.', payload.channelName);
        },
      );
    },
  });

  const handleToggleRun = () => {
    unlockAudio();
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
  const onKeydown = (e: KeyboardEvent) => {
    if (disposed || !isContextValid()) {
      disposeInvalidated();
      return;
    }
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
  };
  window.addEventListener('keydown', onKeydown);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (disposed || !isContextValid()) {
      disposeInvalidated();
      return;
    }
    if (area !== 'local') return;
    if (changes[STORAGE_KEYS.settings]?.newValue) {
      settings = sanitizeSettings(changes[STORAGE_KEYS.settings].newValue as Partial<QueueSettings>);
      engine.updateSettings(settings);
      overlay.render(settings, engine.getStats(), engine.getContext());
    }
    if (changes[STORAGE_KEYS.stats]?.newValue) {
      const incoming = changes[STORAGE_KEYS.stats].newValue as Partial<RuntimeStats>;
      const current = engine.getStats();
      if (incoming.isRunning === false && current.isRunning) {
        if (autoResumeTimer !== null) {
          clearTimeout(autoResumeTimer);
          autoResumeTimer = null;
        }
        engine.stop(incoming.stoppedReason || 'Stopped from popup');
      } else if (incoming.alarmActive === false && current.alarmActive) {
        engine.silenceAlarm(false);
        overlay.render(settings, engine.getStats(), engine.getContext());
      }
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
        if (autoResumeTimer !== null) {
          clearTimeout(autoResumeTimer);
          autoResumeTimer = null;
        }
        if (message.settings) {
          persistSettings(sanitizeSettings({ ...settings, ...message.settings }));
        }
        engine.start();
        overlay.render(settings, engine.getStats(), engine.getContext());
        sendResponse({ ok: true, stats: engine.getStats(), context: engine.getContext() });
        return false;
      }
      case 'G1AX_STOP': {
        if (autoResumeTimer !== null) {
          clearTimeout(autoResumeTimer);
          autoResumeTimer = null;
        }
        engine.stop(message.reason || 'Stopped by user');
        overlay.render(settings, engine.getStats(), engine.getContext());
        sendResponse({ ok: true, stats: engine.getStats(), context: engine.getContext() });
        return false;
      }
      case 'G1AX_SILENCE_ALARM': {
        engine.silenceAlarm(true);
        overlay.render(settings, engine.getStats(), engine.getContext());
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
        const vol = message.soundVolume ?? settings.soundVolume;
        const pack = message.soundPack ?? settings.soundPack;
        if (!playChime(vol, 'join', pack)) {
          safeSendMessage({
            type: 'G1AX_PLAY_SOUND',
            soundVolume: vol,
            variant: 'join',
            soundPack: pack,
          } satisfies ExtensionMessage);
        }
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
