'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Check,
  ChevronDown,
  Crosshair,
  Eye,
  Layers,
  Mail,
  MoreHorizontal,
  MousePointerClick,
  Radio,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Terminal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  ENGINE_META,
  EXTENSION_NAME,
  GITHUB_URL,
  INITIAL_STATS,
  INSTAGRAM_URL,
  PRESETS,
  sanitizeSettings,
  STORAGE_KEYS,
} from '@/shared/defaults';
import { logBrandBanner } from '@/shared/banner';
import { formatLatency } from '@/shared/matcher';
import { playChime } from '@/shared/sound';
import type { DiscordContextInfo, ExtensionMessage, LogEntry, PresetId, QueueSettings, RuntimeStats } from '@/shared/types';
import {
  clearLogs,
  hydrateState,
  isExtensionRuntime,
  openExternalUrl,
  resetStats,
  runScanNow,
  saveSettings,
  sendTestEmail,
  silenceAlarm,
  startWatching,
  stopWatching,
} from '@/lib/extensionClient';
import { BrandMark } from './BrandMark';
import { LogsSheet } from './LogsSheet';
import { ScopeSheet } from './ScopeSheet';
import { GithubIcon, InstagramIcon } from './SocialIcons';
import { TargetsSheet } from './TargetsSheet';

type ActiveSheet = 'main' | 'targets' | 'scope' | 'logs';
type OpenPopover = 'none' | 'presets' | 'alerts' | 'more';

function presetIcon(id: PresetId) {
  switch (id) {
    case 'mctiers-instant':
      return <Zap size={17} strokeWidth={1.85} />;
    case 'classic-script':
      return <Terminal size={17} strokeWidth={1.85} />;
    case 'turbo-duel':
      return <Radio size={17} strokeWidth={1.85} />;
    case 'safe-auto-stop':
      return <ShieldCheck size={17} strokeWidth={1.85} />;
    case 'multi-label':
      return <Layers size={17} strokeWidth={1.85} />;
    case 'dry-run':
      return <Eye size={17} strokeWidth={1.85} />;
    default:
      return <SlidersHorizontal size={17} strokeWidth={1.85} />;
  }
}

export function QueuePopup() {
  const [settings, setSettings] = useState<QueueSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<RuntimeStats>(INITIAL_STATS);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [context, setContext] = useState<DiscordContextInfo>({
    isDiscordTab: false,
    tabId: null,
    url: null,
    guildId: null,
    channelId: null,
    channelName: null,
    connected: false,
  });
  const [isExt, setIsExt] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [sheet, setSheet] = useState<ActiveSheet>('main');
  const [popover, setPopover] = useState<OpenPopover>('none');
  const [isToggling, setIsToggling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    logBrandBanner('Extension Popup', 'Ready');
    let alive = true;
    hydrateState().then((res) => {
      if (!alive) return;
      setIsExt(res.isExtension);
      setSettings(res.settings);
      setStats(res.stats);
      setLogs(res.logs);
      setContext(res.context);
      setHydrated(true);
    });

    if (isExtensionRuntime()) {
      const listener = (message: ExtensionMessage, sender: chrome.runtime.MessageSender) => {
        if (message.type === 'G1AX_STATE_CHANGED') {
          setStats((prev) => ({ ...prev, ...message.stats }));
          setContext((prev) => ({
            ...prev,
            ...message.context,
            tabId: prev.tabId ?? sender.tab?.id ?? null,
            isDiscordTab: prev.isDiscordTab || Boolean(message.context?.isDiscordTab),
            connected: true,
          }));
          if (message.latestLog) {
            setLogs((prev) => [message.latestLog!, ...prev.filter((x) => x.id !== message.latestLog!.id)].slice(0, 120));
          }
        }
      };

      const storageListener = (
        changes: Record<string, chrome.storage.StorageChange>,
        area: string,
      ) => {
        if (area !== 'local') return;
        if (changes[STORAGE_KEYS.settings]?.newValue) {
          setSettings(sanitizeSettings(changes[STORAGE_KEYS.settings].newValue as Partial<QueueSettings>));
        }
        if (changes[STORAGE_KEYS.stats]?.newValue) {
          setStats((prev) => ({
            ...prev,
            ...(changes[STORAGE_KEYS.stats].newValue as Partial<RuntimeStats>),
          }));
        }
        if (Array.isArray(changes[STORAGE_KEYS.logs]?.newValue)) {
          setLogs(changes[STORAGE_KEYS.logs].newValue as LogEntry[]);
        }
      };

      chrome.runtime.onMessage.addListener(listener);
      chrome.storage.onChanged.addListener(storageListener);
      return () => {
        alive = false;
        chrome.runtime.onMessage.removeListener(listener);
        chrome.storage.onChanged.removeListener(storageListener);
      };
    }

    return () => {
      alive = false;
    };
  }, []);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (popover === 'none') return;
    const onDown = (e: MouseEvent) => {
      if (shellRef.current && !shellRef.current.contains(e.target as Node)) {
        setPopover('none');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover('none');
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [popover]);

  const applyPatch = useCallback(
    async (patch: Partial<QueueSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      const result = await saveSettings(next, context.tabId, context.connected);
      setSettings(result.settings);
      if (result.stats) setStats(result.stats);
      if (result.context) setContext((prev) => ({ ...prev, ...result.context }));
    },
    [settings, context.tabId, context.connected],
  );

  const selectPreset = useCallback(
    async (presetId: Exclude<PresetId, 'custom'>) => {
      const found = PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      await applyPatch(found.patch);
      setPopover('none');
      showToast(`Profile: ${found.name}`);
    },
    [applyPatch, showToast],
  );

  const handleToggleRun = useCallback(async () => {
    if (isToggling) return;
    if (!isExt) {
      showToast('Install dist/ in Chrome & open Discord to run');
      return;
    }

    if (stats.isRunning) {
      setIsToggling(true);
      try {
        const res = await stopWatching(context.tabId, stats);
        setStats(res.stats);
        showToast('Watcher stopped');
      } finally {
        setIsToggling(false);
      }
      return;
    }

    if (!context.isDiscordTab) {
      openExternalUrl('https://discord.com/app');
      return;
    }

    setIsToggling(true);
    try {
      const res = await startWatching(context.tabId, settings);
      if (res.ok && res.stats) {
        setStats(res.stats);
        if (res.context) setContext((prev) => ({ ...prev, ...res.context, connected: true }));
        showToast(settings.dryRun ? 'Dry-run watching active' : 'Watching Discord queue');
      } else {
        setStats((prev) => ({ ...prev, isRunning: false, alarmActive: false, activityLevel: 0 }));
        showToast(res.error || 'Could not start watcher');
      }
    } finally {
      setIsToggling(false);
    }
  }, [isToggling, isExt, context.isDiscordTab, context.tabId, stats, settings, showToast]);

  const handleSilenceAlarm = useCallback(async () => {
    await silenceAlarm(context.tabId);
    setStats((prev) => ({ ...prev, alarmActive: false }));
    showToast('Alarm silenced');
  }, [context.tabId, showToast]);

  const handleScanNow = useCallback(async () => {
    setPopover('none');
    if (!isExt || !context.isDiscordTab) {
      showToast('Open a Discord channel to scan');
      return;
    }
    const res = await runScanNow(context.tabId);
    if (!res.ok) {
      showToast(res.error || 'Scan failed');
      return;
    }
    if (res.logs) setLogs(res.logs);
    if (res.stats) setStats(res.stats);
    showToast(
      res.matches > 0
        ? `Highlighted ${res.matches} match${res.matches === 1 ? '' : 'es'}`
        : 'No matching buttons visible',
    );
  }, [isExt, context.isDiscordTab, context.tabId, showToast]);

  const handleClearLogs = useCallback(async () => {
    await clearLogs(context.tabId);
    setLogs([]);
    showToast('Logs cleared');
  }, [context.tabId, showToast]);

  const handleResetStats = useCallback(async () => {
    const nextStats = await resetStats(context.tabId);
    setStats(nextStats);
    showToast('Stats reset');
  }, [context.tabId, showToast]);

  const handleTestSound = useCallback(() => {
    playChime(settings.soundVolume, 'join', settings.soundPack);
  }, [settings.soundVolume, settings.soundPack]);

  const handleTestEmail = useCallback(async () => {
    const res = await sendTestEmail(settings, context.channelName);
    showToast(res.ok ? res.message || 'Test email sent' : res.error || 'Email test failed');
    return res;
  }, [settings, context.channelName, showToast]);

  const activePreset = PRESETS.find((p) => p.id === settings.presetId);
  const presetTitle = activePreset ? activePreset.name : 'Custom Profile';
  const primaryLabel = settings.targetLabels[0] || 'Join Queue';
  const extraCount = settings.targetLabels.length > 1 ? ` +${settings.targetLabels.length - 1}` : '';
  const emailActive = settings.emailAlertEnabled && Boolean(settings.web3FormsKey.trim());
  const alertsOn = settings.soundEnabled || settings.notificationsEnabled || emailActive;
  const activeAlertLabels = [
    settings.soundEnabled ? 'Sound' : null,
    settings.notificationsEnabled ? 'Desktop' : null,
    emailActive ? 'Email' : null,
  ].filter(Boolean);
  const scopeSummary =
    settings.scopeMode === 'current-channel'
      ? context.channelName || settings.lockedChannelLabel || 'Current channel'
      : settings.scopeMode === 'current-guild'
        ? 'Current server'
        : settings.scopeMode === 'custom-channels'
          ? `${settings.customChannelIds.length} channel IDs`
          : 'Any channel';

  const activityPct = stats.isRunning
    ? Math.round(Math.max(0.14, Math.min(1, stats.activityLevel || 0.18)) * 100)
    : 0;

  return (
    <div className="popup-shell" ref={shellRef} data-hydrated={hydrated ? 'true' : 'false'}>
      {/* Header matching Loom-style clean brand lockup + Bell & More icons */}
      <header className="popup-header">
        <div className="brand-lockup" title={EXTENSION_NAME}>
          <BrandMark size={26} />
          <h1 className="brand-title">{EXTENSION_NAME}</h1>
        </div>
        <div className="header-actions" style={{ position: 'relative' }}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Notification & alert settings"
            aria-expanded={popover === 'alerts'}
            onClick={() => setPopover(popover === 'alerts' ? 'none' : 'alerts')}
          >
            <Bell size={18} strokeWidth={1.9} />
            {alertsOn && <span className="alert-dot" aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="More options"
            aria-expanded={popover === 'more'}
            onClick={() => setPopover(popover === 'more' ? 'none' : 'more')}
          >
            <MoreHorizontal size={19} strokeWidth={1.9} />
          </button>

          {popover === 'alerts' && (
            <div className="popover-menu header-popover" role="dialog" aria-label="Quick alerts">
              <button
                type="button"
                className={`popover-option ${settings.soundEnabled ? 'active' : ''}`}
                onClick={() => applyPatch({ soundEnabled: !settings.soundEnabled })}
              >
                <span className="popover-option-left">
                  <Volume2 size={17} strokeWidth={1.85} />
                  <span className="popover-option-text">
                    <span className="popover-option-title">Sound chime</span>
                    <span className="popover-option-sub">Play tone when clicked</span>
                  </span>
                </span>
                {settings.soundEnabled && (
                  <span className="check-circle" aria-hidden="true">
                    <Check size={12} strokeWidth={2.8} />
                  </span>
                )}
              </button>
              <button
                type="button"
                className={`popover-option ${settings.notificationsEnabled ? 'active' : ''}`}
                onClick={() => applyPatch({ notificationsEnabled: !settings.notificationsEnabled })}
              >
                <span className="popover-option-left">
                  <Bell size={17} strokeWidth={1.85} />
                  <span className="popover-option-text">
                    <span className="popover-option-title">Desktop alert</span>
                    <span className="popover-option-sub">Show OS notification</span>
                  </span>
                </span>
                {settings.notificationsEnabled && (
                  <span className="check-circle" aria-hidden="true">
                    <Check size={12} strokeWidth={2.8} />
                  </span>
                )}
              </button>
              <button
                type="button"
                className={`popover-option ${emailActive ? 'active' : ''}`}
                onClick={() => {
                  if (!settings.web3FormsKey.trim()) {
                    setPopover('none');
                    setSheet('scope');
                    showToast('Add your Web3Forms key in Scope');
                    return;
                  }
                  applyPatch({ emailAlertEnabled: !settings.emailAlertEnabled });
                }}
              >
                <span className="popover-option-left">
                  <Mail size={17} strokeWidth={1.85} />
                  <span className="popover-option-text">
                    <span className="popover-option-title">Email alert</span>
                    <span className="popover-option-sub">
                      {settings.web3FormsKey.trim() ? 'Web3Forms connected' : 'Set key in Scope'}
                    </span>
                  </span>
                </span>
                {emailActive && (
                  <span className="check-circle" aria-hidden="true">
                    <Check size={12} strokeWidth={2.8} />
                  </span>
                )}
              </button>
              <div className="popover-divider" />
              <button type="button" className="popover-option" onClick={handleTestSound}>
                <span className="popover-option-left">
                  <Radio size={16} strokeWidth={1.85} />
                  <span className="popover-option-title">Test chime sound</span>
                </span>
              </button>
              {settings.web3FormsKey.trim() && (
                <button
                  type="button"
                  className="popover-option"
                  onClick={() => {
                    setPopover('none');
                    void handleTestEmail();
                  }}
                >
                  <span className="popover-option-left">
                    <Mail size={16} strokeWidth={1.85} />
                    <span className="popover-option-title">Send test email</span>
                  </span>
                </button>
              )}
            </div>
          )}

          {popover === 'more' && (
            <div className="popover-menu header-popover" role="menu" aria-label="More actions">
              <button type="button" className="popover-option" role="menuitem" onClick={handleScanNow}>
                <span className="popover-option-left">
                  <ScanSearch size={17} strokeWidth={1.85} />
                  <span className="popover-option-title">Scan channel now</span>
                </span>
              </button>
              <button
                type="button"
                className={`popover-option ${settings.overlayEnabled ? 'active' : ''}`}
                role="menuitem"
                onClick={() => {
                  applyPatch({ overlayEnabled: !settings.overlayEnabled });
                  setPopover('none');
                }}
              >
                <span className="popover-option-left">
                  <Layers size={17} strokeWidth={1.85} />
                  <span className="popover-option-title">Floating overlay</span>
                </span>
                {settings.overlayEnabled && (
                  <span className="check-circle" aria-hidden="true">
                    <Check size={12} strokeWidth={2.8} />
                  </span>
                )}
              </button>
              <button
                type="button"
                className="popover-option"
                role="menuitem"
                onClick={() => {
                  applyPatch(DEFAULT_SETTINGS);
                  setPopover('none');
                  showToast('Defaults restored');
                }}
              >
                <span className="popover-option-left">
                  <RotateCcw size={16} strokeWidth={1.85} />
                  <span className="popover-option-title">Reset defaults</span>
                </span>
              </button>
              <div className="popover-divider" />
              <button
                type="button"
                className="popover-option"
                role="menuitem"
                onClick={() => openExternalUrl(INSTAGRAM_URL)}
              >
                <span className="popover-option-left">
                  <InstagramIcon size={16} />
                  <span className="popover-option-text">
                    <span className="popover-option-title">tech.anupam</span>
                    <span className="popover-option-sub">Instagram</span>
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="popover-option"
                role="menuitem"
                onClick={() => openExternalUrl(GITHUB_URL)}
              >
                <span className="popover-option-left">
                  <GithubIcon size={16} />
                  <span className="popover-option-text">
                    <span className="popover-option-title">tech-anupam</span>
                    <span className="popover-option-sub">GitHub</span>
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
      </header>

      {sheet === 'main' && (
        <>
          {!context.isDiscordTab && isExt && (
            <div className="context-notice">
              <span className="context-notice-text">Discord tab only</span>
              <button
                type="button"
                className="context-notice-link"
                onClick={() => openExternalUrl('https://discord.com/app')}
              >
                Open Discord
              </button>
            </div>
          )}

          {isExt && context.isDiscordTab && !context.connected && (
            <div className="context-notice">
              <span className="context-notice-text">Refresh Discord once to attach</span>
            </div>
          )}

          {/* White-framed lavender primary selector pill opening floating white dropdown */}
          <div className="selector-anchor">
            <button
              type="button"
              className="selector-frame"
              aria-expanded={popover === 'presets'}
              aria-haspopup="listbox"
              onClick={() => setPopover(popover === 'presets' ? 'none' : 'presets')}
            >
              <span className="selector-inner">
                <span className="selector-left">
                  {presetIcon(settings.presetId)}
                  <span className="selector-title">{presetTitle}</span>
                </span>
                <ChevronDown size={17} strokeWidth={2.1} className="selector-chevron" />
              </span>
            </button>

            {popover === 'presets' && (
              <div className="popover-menu" role="listbox" aria-label="Start profile presets">
                {PRESETS.map((preset) => {
                  const selected = settings.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`popover-option ${selected ? 'active' : ''}`}
                      onClick={() => selectPreset(preset.id)}
                    >
                      <span className="popover-option-left">
                        {presetIcon(preset.id)}
                        <span className="popover-option-text">
                          <span className="popover-option-title">{preset.name}</span>
                          <span className="popover-option-sub">{preset.subtitle}</span>
                        </span>
                      </span>
                      {selected && (
                        <span className="check-circle" aria-hidden="true">
                          <Check size={12} strokeWidth={2.8} />
                        </span>
                      )}
                    </button>
                  );
                })}
                <div className="popover-divider" />
                <button
                  type="button"
                  className="popover-option"
                  onClick={() => {
                    setPopover('none');
                    setSheet('targets');
                  }}
                >
                  <span className="popover-option-left">
                    <SlidersHorizontal size={16} strokeWidth={1.85} />
                    <span className="popover-option-title">Customize all settings…</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Stone pill row 1: Target & engine + live lavender bottom scan meter */}
          <button type="button" className="pill-row" onClick={() => setSheet('targets')}>
            <span className="pill-row-left">
              <MousePointerClick size={18} strokeWidth={1.85} className="pill-row-icon" />
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span className="pill-row-label">
                  {primaryLabel}
                  {extraCount}
                </span>
                <span className="pill-row-sub">
                  {ENGINE_META[settings.engineMode].short} · {scopeSummary}
                </span>
              </span>
            </span>
            <span
              className={
                stats.lastLatencyMs !== null
                  ? 'mono-chip'
                  : settings.dryRun
                    ? 'status-badge dry'
                    : 'action-chip'
              }
            >
              {stats.lastLatencyMs !== null
                ? formatLatency(stats.lastLatencyMs)
                : settings.dryRun
                  ? 'Dry'
                  : 'Edit'}
            </span>
            <span className="row-meter" aria-hidden="true">
              <span className="row-meter-fill" style={{ width: `${activityPct}%` }} />
            </span>
          </button>

          {/* Stone pill row 2: Auto-Stop guard */}
          <button
            type="button"
            className="pill-row"
            aria-pressed={settings.autoStopEnabled}
            onClick={() => applyPatch({ presetId: 'custom', autoStopEnabled: !settings.autoStopEnabled })}
          >
            <span className="pill-row-left">
              <ShieldCheck size={18} strokeWidth={1.85} className="pill-row-icon" />
              <span className="pill-row-label">
                Auto-Stop ({settings.maxClicks} {settings.maxClicks === 1 ? 'click' : 'clicks'})
              </span>
            </span>
            <span className={`status-badge ${settings.autoStopEnabled ? 'on' : ''}`}>
              {settings.autoStopEnabled ? 'On' : 'Off'}
            </span>
          </button>

          {/* Stone pill row 3: Sound & Alerts toggle */}
          <button
            type="button"
            className="pill-row"
            aria-pressed={alertsOn}
            onClick={() => {
              const nextOn = !alertsOn;
              applyPatch({
                soundEnabled: nextOn,
                notificationsEnabled: nextOn,
                emailAlertEnabled: settings.web3FormsKey.trim() ? nextOn : false,
              });
            }}
          >
            <span className="pill-row-left">
              {alertsOn ? (
                <Volume2 size={18} strokeWidth={1.85} className="pill-row-icon" />
              ) : (
                <VolumeX size={18} strokeWidth={1.85} className="pill-row-icon" />
              )}
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span className="pill-row-label">Sound & Alerts</span>
                {emailActive && (
                  <span className="pill-row-sub">{activeAlertLabels.join(' · ')}</span>
                )}
              </span>
            </span>
            <span className={`status-badge ${alertsOn ? 'on' : ''}`}>{alertsOn ? 'On' : 'Off'}</span>
          </button>

          {/* Warm coral-orange primary pill CTA */}
          <div className="cta-row">
            <button
              type="button"
              disabled={isToggling}
              className={`primary-cta ${stats.isRunning ? 'running' : ''}`}
              onClick={handleToggleRun}
            >
              {stats.isRunning && <Square size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />}
              {stats.isRunning
                ? 'Stop Watching'
                : !context.isDiscordTab && isExt
                  ? 'Open Discord'
                  : settings.dryRun
                    ? 'Start Dry-Run'
                    : 'Start Watching'}
            </button>
            {stats.alarmActive && (
              <button
                type="button"
                className="silence-btn"
                title="Silence repeating queue alarm"
                aria-label="Silence repeating alarm"
                onClick={handleSilenceAlarm}
              >
                <VolumeX size={18} strokeWidth={2} />
              </button>
            )}
          </div>

          {(stats.isRunning || stats.totalClicks > 0 || stats.stoppedReason || stats.tabThrottled) && (
            <div className="session-line">
              <span>
                {stats.tabThrottled
                  ? 'Tab throttled — use Observer'
                  : stats.isRunning
                    ? `Active · ${settings.hotkeyCombo}`
                    : stats.stoppedReason || 'Ready'}
              </span>
              <span className="session-mono">
                {stats.sessionClicks > 0 ? `${stats.sessionClicks} hit` : `${stats.totalClicks} total`}
              </span>
            </div>
          )}

          <div className="bottom-divider" />

          {/* Three circular bottom utility buttons mirroring reference */}
          <nav className="bottom-tools" aria-label="Extension settings panels">
            <button
              type="button"
              className="tool-btn"
              onClick={() => setSheet('targets')}
            >
              <span className="tool-circle">
                <Crosshair size={18} strokeWidth={1.85} />
              </span>
              <span className="tool-label">Targets</span>
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => setSheet('scope')}
            >
              <span className="tool-circle">
                <SlidersHorizontal size={18} strokeWidth={1.85} />
              </span>
              <span className="tool-label">Scope</span>
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => setSheet('logs')}
            >
              <span className="tool-circle">
                <Activity size={18} strokeWidth={1.85} />
              </span>
              <span className="tool-label">Logs</span>
            </button>
          </nav>

          <footer className="creator-footer">
            <span>by</span>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              className="creator-link"
              onClick={(e) => {
                if (isExt) {
                  e.preventDefault();
                  openExternalUrl(INSTAGRAM_URL);
                }
              }}
            >
              <InstagramIcon size={12} />
              tech.anupam
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="creator-link"
              onClick={(e) => {
                if (isExt) {
                  e.preventDefault();
                  openExternalUrl(GITHUB_URL);
                }
              }}
            >
              <GithubIcon size={12} />
              tech-anupam
            </a>
          </footer>
        </>
      )}

      {sheet === 'targets' && (
        <TargetsSheet
          settings={settings}
          isRunning={stats.isRunning}
          onPatch={applyPatch}
          onBack={() => setSheet('main')}
        />
      )}

      {sheet === 'scope' && (
        <ScopeSheet
          settings={settings}
          context={context}
          isRunning={stats.isRunning}
          onPatch={applyPatch}
          onScanNow={handleScanNow}
          onTestSound={handleTestSound}
          onTestEmail={handleTestEmail}
          onBack={() => setSheet('main')}
        />
      )}

      {sheet === 'logs' && (
        <LogsSheet
          stats={stats}
          logs={logs}
          onClearLogs={handleClearLogs}
          onResetStats={handleResetStats}
          onScanNow={handleScanNow}
          onBack={() => setSheet('main')}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
