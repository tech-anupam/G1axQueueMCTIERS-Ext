import type { PresetDefinition, QueueSettings, RuntimeStats } from './types';

export const EXTENSION_NAME = 'G1axQueueMCTIERS-Ext';
export const EXTENSION_CREATOR = 'tech.anupam';
export const INSTAGRAM_URL = 'https://instagram.com/tech.anupam';
export const GITHUB_URL = 'https://github.com/tech-anupam';
export const DEFAULT_WEB3FORMS_KEY = 'c968b7ec-2753-4db2-92a4-3457f33cfae8';
export const SETTINGS_SCHEMA_VERSION = 2;

export const STORAGE_KEYS = {
  settings: 'g1ax_settings_v1',
  stats: 'g1ax_stats_v1',
  logs: 'g1ax_logs_v1',
} as const;

export const MAX_LOGS = 120;

export const DEFAULT_SETTINGS: QueueSettings = {
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  presetId: 'mctiers-instant',
  engineMode: 'observer',
  pollIntervalMs: 0,
  cooldownMs: 0,
  targetLabels: ['Join Queue'],
  matchMode: 'contains',
  caseSensitive: false,
  excludeKeywords: ['Leave', 'Cancel', 'Exit', 'Quit', 'Unqueue', 'Decline'],
  scopeMode: 'current-channel',
  lockedChannelId: null,
  lockedChannelLabel: null,
  lockedGuildId: null,
  customChannelIds: [],
  autoStopEnabled: false,
  maxClicks: 1,
  onlyNewButtons: false,
  useSyntheticEvents: false,
  dryRun: false,
  soundEnabled: true,
  soundPack: 'mctiers-alarm',
  soundVolume: 0.9,
  alarmRepeatEnabled: true,
  alarmIntervalSec: 1.2,
  notificationsEnabled: true,
  emailAlertEnabled: true,
  web3FormsKey: DEFAULT_WEB3FORMS_KEY,
  alertEmail: '',
  emailCooldownSec: 15,
  discordWebhookUrl: '',
  overlayEnabled: true,
  overlayPosition: 'bottom-right',
  overlayCollapsed: false,
  autoResume: true,
  hotkeyEnabled: true,
  hotkeyCombo: 'Alt+Shift+Q',
};

export const INITIAL_STATS: RuntimeStats = {
  isRunning: false,
  alarmActive: false,
  startedAt: null,
  totalClicks: 0,
  sessionClicks: 0,
  totalScans: 0,
  lastMatchLabel: null,
  lastLatencyMs: null,
  avgLatencyMs: null,
  bestLatencyMs: null,
  lastClickAt: null,
  lastPulseAt: null,
  activityLevel: 0,
  stoppedReason: null,
  tabThrottled: false,
};

export const PRESETS: PresetDefinition[] = [
  {
    id: 'mctiers-instant',
    name: 'MCTiers Instant',
    subtitle: '0ms Observer · continuous · repeating alarm',
    patch: {
      presetId: 'mctiers-instant',
      engineMode: 'observer',
      matchMode: 'contains',
      targetLabels: ['Join Queue'],
      excludeKeywords: ['Leave', 'Cancel', 'Exit', 'Quit', 'Unqueue', 'Decline'],
      autoStopEnabled: false,
      onlyNewButtons: false,
      alarmRepeatEnabled: true,
      dryRun: false,
      cooldownMs: 0,
      pollIntervalMs: 0,
    },
  },
  {
    id: 'classic-script',
    name: 'Classic Script (1:1)',
    subtitle: 'Exact Join Queue · 1ms poll · no auto-stop',
    patch: {
      presetId: 'classic-script',
      engineMode: 'poll',
      pollIntervalMs: 1,
      cooldownMs: 0,
      matchMode: 'exact',
      caseSensitive: true,
      targetLabels: ['Join Queue'],
      excludeKeywords: [],
      scopeMode: 'any',
      autoStopEnabled: false,
      onlyNewButtons: false,
      useSyntheticEvents: false,
      alarmRepeatEnabled: true,
      dryRun: false,
    },
  },
  {
    id: 'turbo-duel',
    name: 'Turbo Hybrid',
    subtitle: '0ms Observer + RAF · non-stop sweep',
    patch: {
      presetId: 'turbo-duel',
      engineMode: 'hybrid',
      matchMode: 'contains',
      targetLabels: ['Join Queue', 'Accept'],
      excludeKeywords: ['Leave', 'Cancel', 'Exit', 'Quit', 'Unqueue', 'Decline'],
      autoStopEnabled: false,
      onlyNewButtons: false,
      alarmRepeatEnabled: true,
      dryRun: false,
      cooldownMs: 0,
      pollIntervalMs: 0,
    },
  },
  {
    id: 'safe-auto-stop',
    name: 'Safe Single-Shot',
    subtitle: 'Exact label · 1 click auto-stop',
    patch: {
      presetId: 'safe-auto-stop',
      engineMode: 'observer',
      matchMode: 'exact',
      targetLabels: ['Join Queue'],
      excludeKeywords: ['Leave', 'Cancel', 'Exit', 'Quit', 'Unqueue', 'Decline'],
      autoStopEnabled: true,
      maxClicks: 1,
      onlyNewButtons: true,
      dryRun: false,
      cooldownMs: 2500,
    },
  },
  {
    id: 'multi-label',
    name: 'Multi-Queue Match',
    subtitle: 'Join Queue, Accept, Ready, Enter',
    patch: {
      presetId: 'multi-label',
      engineMode: 'hybrid',
      matchMode: 'contains',
      targetLabels: ['Join Queue', 'Enter Queue', 'Accept', 'Ready'],
      excludeKeywords: ['Leave', 'Cancel', 'Exit', 'Quit', 'Unqueue', 'Decline'],
      autoStopEnabled: true,
      maxClicks: 1,
      onlyNewButtons: true,
      dryRun: false,
      cooldownMs: 1200,
    },
  },
  {
    id: 'dry-run',
    name: 'Dry-Run Test',
    subtitle: 'Highlight matches without clicking',
    patch: {
      presetId: 'dry-run',
      engineMode: 'observer',
      autoStopEnabled: false,
      dryRun: true,
      onlyNewButtons: false,
      cooldownMs: 800,
    },
  },
];

export const ENGINE_META = {
  observer: {
    label: 'Instant Observer',
    short: 'Observer',
    detail: 'Microtask DOM watch with zero polling overhead',
  },
  hybrid: {
    label: 'Hybrid (Obs + RAF)',
    short: 'Hybrid',
    detail: 'MutationObserver plus animation-frame fallback sweep',
  },
  poll: {
    label: 'Turbo Poll',
    short: 'Poll',
    detail: 'Scoped timer polling for unusual embeds or frames',
  },
} as const;

export const SCOPE_META = {
  'current-channel': {
    label: 'Current channel',
    detail: 'Locks clicks to the active Discord channel',
  },
  'current-guild': {
    label: 'Current server',
    detail: 'Watches any channel inside this Discord server',
  },
  any: {
    label: 'Any Discord channel',
    detail: 'Matches across every open Discord channel',
  },
  'custom-channels': {
    label: 'Custom channel IDs',
    detail: 'Only fires inside your allowlisted channel IDs',
  },
} as const;

export function parseDiscordUrl(rawUrl: string | null | undefined): {
  isDiscord: boolean;
  guildId: string | null;
  channelId: string | null;
} {
  if (!rawUrl) return { isDiscord: false, guildId: null, channelId: null };
  try {
    const parsed = new URL(rawUrl);
    const hostOk =
      parsed.hostname === 'discord.com' ||
      parsed.hostname === 'ptb.discord.com' ||
      parsed.hostname === 'canary.discord.com';
    if (!hostOk) return { isDiscord: false, guildId: null, channelId: null };
    const match = parsed.pathname.match(/^\/channels\/([^/]+)\/([^/]+)/);
    return {
      isDiscord: true,
      guildId: match ? match[1] : null,
      channelId: match ? match[2] : null,
    };
  } catch {
    return { isDiscord: false, guildId: null, channelId: null };
  }
}

export const SOUND_META = {
  'mctiers-alarm': {
    label: 'Queue Alarm',
    detail: 'Punchy ascending alert built to cut through game audio',
  },
  'crisp-chime': {
    label: 'Crisp Chime',
    detail: 'Bright 3-note studio bell chord with warm shimmer',
  },
  'radar-ping': {
    label: 'Radar Ping',
    detail: 'Dual high-clarity sonar pulses for instant focus',
  },
} as const;

export function sanitizeSettings(raw?: Partial<QueueSettings> | null): QueueSettings {
  const needsV2Migration = raw !== undefined && raw !== null && (raw.schemaVersion ?? 1) < SETTINGS_SCHEMA_VERSION;
  const merged: QueueSettings = { ...DEFAULT_SETTINGS, ...(raw || {}) };

  if (needsV2Migration) {
    merged.schemaVersion = SETTINGS_SCHEMA_VERSION;
    if (!merged.web3FormsKey) {
      merged.web3FormsKey = DEFAULT_WEB3FORMS_KEY;
      merged.emailAlertEnabled = true;
    }
    if (merged.presetId === 'mctiers-instant') {
      merged.autoStopEnabled = false;
      merged.cooldownMs = 0;
      merged.pollIntervalMs = 0;
      merged.onlyNewButtons = false;
      merged.alarmRepeatEnabled = true;
    }
    merged.soundPack = 'mctiers-alarm';
    merged.soundVolume = Math.max(merged.soundVolume || 0.9, 0.85);
  }

  merged.schemaVersion = SETTINGS_SCHEMA_VERSION;
  merged.pollIntervalMs = clampInt(merged.pollIntervalMs, 0, 5000, DEFAULT_SETTINGS.pollIntervalMs);
  merged.cooldownMs = clampInt(merged.cooldownMs, 0, 30000, DEFAULT_SETTINGS.cooldownMs);
  merged.maxClicks = clampInt(merged.maxClicks, 1, 999, DEFAULT_SETTINGS.maxClicks);
  merged.soundVolume = Math.max(0.1, Math.min(1, Number(merged.soundVolume) || DEFAULT_SETTINGS.soundVolume));
  merged.alarmIntervalSec = Math.max(0.5, Math.min(15, Number(merged.alarmIntervalSec) || DEFAULT_SETTINGS.alarmIntervalSec));
  merged.alarmRepeatEnabled = Boolean(merged.alarmRepeatEnabled);
  if (
    merged.soundPack !== 'mctiers-alarm' &&
    merged.soundPack !== 'crisp-chime' &&
    merged.soundPack !== 'radar-ping'
  ) {
    merged.soundPack = DEFAULT_SETTINGS.soundPack;
  }
  merged.web3FormsKey =
    typeof raw?.web3FormsKey === 'string' && !needsV2Migration
      ? raw.web3FormsKey.trim()
      : merged.web3FormsKey.trim();
  merged.alertEmail = typeof merged.alertEmail === 'string' ? merged.alertEmail.trim() : '';
  merged.discordWebhookUrl = typeof merged.discordWebhookUrl === 'string' ? merged.discordWebhookUrl.trim() : '';
  merged.emailCooldownSec = clampInt(merged.emailCooldownSec, 0, 3600, DEFAULT_SETTINGS.emailCooldownSec);
  merged.emailAlertEnabled = Boolean(merged.emailAlertEnabled);
  merged.targetLabels = Array.isArray(merged.targetLabels)
    ? merged.targetLabels.map((v) => String(v).trim()).filter(Boolean)
    : [...DEFAULT_SETTINGS.targetLabels];
  if (merged.targetLabels.length === 0) {
    merged.targetLabels = [...DEFAULT_SETTINGS.targetLabels];
  }
  merged.excludeKeywords = Array.isArray(merged.excludeKeywords)
    ? merged.excludeKeywords.map((v) => String(v).trim()).filter(Boolean)
    : [...DEFAULT_SETTINGS.excludeKeywords];
  merged.customChannelIds = Array.isArray(merged.customChannelIds)
    ? merged.customChannelIds.map((v) => String(v).trim()).filter(Boolean)
    : [];
  return merged;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
