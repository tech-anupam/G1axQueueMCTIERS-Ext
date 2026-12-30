export type EngineMode = 'observer' | 'hybrid' | 'poll';

export type MatchMode = 'exact' | 'contains' | 'regex';

export type ScopeMode = 'current-channel' | 'current-guild' | 'any' | 'custom-channels';

export type OverlayPosition = 'top-right' | 'bottom-right' | 'bottom-left' | 'top-left';

export type SoundPack = 'mctiers-alarm' | 'crisp-chime' | 'radar-ping';

export type PresetId =
  | 'mctiers-instant'
  | 'classic-script'
  | 'turbo-duel'
  | 'safe-auto-stop'
  | 'multi-label'
  | 'dry-run'
  | 'custom';

export interface QueueSettings {
  schemaVersion?: number;
  presetId: PresetId;
  engineMode: EngineMode;
  pollIntervalMs: number;
  cooldownMs: number;
  targetLabels: string[];
  matchMode: MatchMode;
  caseSensitive: boolean;
  excludeKeywords: string[];
  scopeMode: ScopeMode;
  lockedChannelId: string | null;
  lockedChannelLabel: string | null;
  lockedGuildId: string | null;
  customChannelIds: string[];
  autoStopEnabled: boolean;
  maxClicks: number;
  onlyNewButtons: boolean;
  useSyntheticEvents: boolean;
  dryRun: boolean;
  soundEnabled: boolean;
  soundPack: SoundPack;
  soundVolume: number;
  alarmRepeatEnabled: boolean;
  alarmIntervalSec: number;
  notificationsEnabled: boolean;
  emailAlertEnabled: boolean;
  web3FormsKey: string;
  alertEmail: string;
  emailCooldownSec: number;
  discordWebhookUrl: string;
  overlayEnabled: boolean;
  overlayPosition: OverlayPosition;
  overlayCollapsed: boolean;
  autoResume: boolean;
  hotkeyEnabled: boolean;
  hotkeyCombo: string;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  label: string;
  channelName: string;
  channelId: string | null;
  guildId: string | null;
  latencyMs: number;
  engineMode: EngineMode;
  status: 'clicked' | 'matched-dry' | 'skipped-cooldown' | 'skipped-exclude' | 'alert-sent' | 'alert-error';
  reason?: string;
}

export interface RuntimeStats {
  isRunning: boolean;
  alarmActive: boolean;
  startedAt: number | null;
  totalClicks: number;
  sessionClicks: number;
  totalScans: number;
  lastMatchLabel: string | null;
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
  bestLatencyMs: number | null;
  lastClickAt: number | null;
  lastPulseAt: number | null;
  activityLevel: number;
  stoppedReason: string | null;
  tabThrottled: boolean;
}

export interface DiscordContextInfo {
  isDiscordTab: boolean;
  tabId: number | null;
  url: string | null;
  guildId: string | null;
  channelId: string | null;
  channelName: string | null;
  connected: boolean;
}

export interface PresetDefinition {
  id: Exclude<PresetId, 'custom'>;
  name: string;
  subtitle: string;
  patch: Partial<QueueSettings>;
}

export interface StorageShape {
  settings: QueueSettings;
  stats: RuntimeStats;
  logs: LogEntry[];
}

export type ExtensionMessage =
  | { type: 'G1AX_GET_STATE' }
  | { type: 'G1AX_START'; settings?: Partial<QueueSettings> }
  | { type: 'G1AX_STOP'; reason?: string }
  | { type: 'G1AX_UPDATE_SETTINGS'; settings: Partial<QueueSettings> }
  | { type: 'G1AX_SCAN_NOW' }
  | { type: 'G1AX_CLEAR_LOGS' }
  | { type: 'G1AX_RESET_STATS' }
  | { type: 'G1AX_TEST_SOUND'; soundPack?: SoundPack; soundVolume?: number }
  | { type: 'G1AX_PLAY_SOUND'; soundVolume: number; variant: 'join' | 'dry' | 'start'; soundPack: SoundPack }
  | { type: 'G1AX_OFFSCREEN_PLAY'; soundVolume: number; variant: 'join' | 'dry' | 'start'; soundPack: SoundPack }
  | { type: 'G1AX_SILENCE_ALARM' }
  | { type: 'G1AX_STATE_CHANGED'; stats: RuntimeStats; context: DiscordContextInfo; latestLog?: LogEntry }
  | { type: 'G1AX_NOTIFY'; title: string; message: string; label: string; latencyMs: number; channelName: string }
  | {
      type: 'G1AX_SEND_EMAIL_ALERT';
      label: string;
      channelName: string;
      latencyMs: number;
      engineMode: EngineMode;
      isTest?: boolean;
      overrideKey?: string;
      overrideEmail?: string;
      overrideWebhook?: string;
    }
  | { type: 'G1AX_TOGGLE_REQUEST' }
  | { type: 'G1AX_BADGE_UPDATE'; isRunning: boolean; clicks: number }
  | { type: 'G1AX_GET_ACTIVE_DISCORD' }
  | { type: 'G1AX_SET_OVERLAY_COLLAPSED'; collapsed: boolean };
