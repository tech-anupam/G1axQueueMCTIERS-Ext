import { DEFAULT_SETTINGS, DEFAULT_WEB3FORMS_KEY, INITIAL_STATS, parseDiscordUrl, sanitizeSettings, STORAGE_KEYS } from '@/shared/defaults';
import type { DiscordContextInfo, ExtensionMessage, LogEntry, QueueSettings, RuntimeStats } from '@/shared/types';

export interface HydratedState {
  isExtension: boolean;
  settings: QueueSettings;
  stats: RuntimeStats;
  logs: LogEntry[];
  context: DiscordContextInfo;
}

export function isExtensionRuntime(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id) && Boolean(chrome.storage?.local);
}

async function queryActiveTab(): Promise<{ tabId: number | null; url: string | null; isDiscord: boolean; guildId: string | null; channelId: string | null }> {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'G1AX_GET_ACTIVE_DISCORD' } satisfies ExtensionMessage);
    if (res) return res;
  } catch {
    // fallback direct query
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const parsed = parseDiscordUrl(tab?.url);
    return {
      tabId: tab?.id ?? null,
      url: tab?.url ?? null,
      isDiscord: parsed.isDiscord,
      guildId: parsed.guildId,
      channelId: parsed.channelId,
    };
  } catch {
    return { tabId: null, url: null, isDiscord: false, guildId: null, channelId: null };
  }
}

export async function hydrateState(): Promise<HydratedState> {
  if (!isExtensionRuntime()) {
    let previewSettings = DEFAULT_SETTINGS;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.settings);
      if (saved) previewSettings = sanitizeSettings(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
    return {
      isExtension: false,
      settings: previewSettings,
      stats: INITIAL_STATS,
      logs: [],
      context: {
        isDiscordTab: false,
        tabId: null,
        url: null,
        guildId: null,
        channelId: null,
        channelName: null,
        connected: false,
      },
    };
  }

  const stored = await chrome.storage.local.get([STORAGE_KEYS.settings, STORAGE_KEYS.stats, STORAGE_KEYS.logs]);
  let settings = sanitizeSettings((stored[STORAGE_KEYS.settings] as Partial<QueueSettings> | undefined) || DEFAULT_SETTINGS);
  let stats: RuntimeStats = { ...INITIAL_STATS, ...((stored[STORAGE_KEYS.stats] as Partial<RuntimeStats> | undefined) || {}) };
  const rawLogs = stored[STORAGE_KEYS.logs];
  let logs: LogEntry[] = Array.isArray(rawLogs) ? (rawLogs as LogEntry[]) : [];

  const tab = await queryActiveTab();
  let context: DiscordContextInfo = {
    isDiscordTab: tab.isDiscord,
    tabId: tab.tabId,
    url: tab.url,
    guildId: tab.guildId,
    channelId: tab.channelId,
    channelName: null,
    connected: false,
  };

  if (tab.isDiscord && tab.tabId !== null) {
    try {
      const live = await chrome.tabs.sendMessage(tab.tabId, { type: 'G1AX_GET_STATE' } satisfies ExtensionMessage);
      if (live?.ok) {
        settings = sanitizeSettings(live.settings);
        stats = { ...INITIAL_STATS, ...live.stats };
        logs = Array.isArray(live.logs) ? live.logs : logs;
        context = { ...live.context, tabId: tab.tabId, connected: true };
      }
    } catch {
      // Discord tab might need a refresh after installing the extension.
      context.connected = false;
      stats = { ...stats, isRunning: false, alarmActive: false, activityLevel: 0 };
    }
  } else {
    // Never show a stale "Stop Watching" button when not connected to a Discord tab.
    stats = { ...stats, isRunning: false, alarmActive: false, activityLevel: 0 };
  }

  return {
    isExtension: true,
    settings,
    stats,
    logs,
    context,
  };
}

export async function saveSettings(
  next: QueueSettings,
  tabId: number | null,
  connected: boolean,
): Promise<{ settings: QueueSettings; stats?: RuntimeStats; context?: DiscordContextInfo }> {
  const clean = sanitizeSettings(next);
  if (!isExtensionRuntime()) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(clean));
    } catch {
      // ignore
    }
    return { settings: clean };
  }

  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: clean });

  if (connected && tabId !== null) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, {
        type: 'G1AX_UPDATE_SETTINGS',
        settings: clean,
      } satisfies ExtensionMessage);
      if (res?.ok) {
        return { settings: sanitizeSettings(res.settings), stats: res.stats, context: res.context };
      }
    } catch {
      // ignore
    }
  }

  return { settings: clean };
}

export async function startWatching(
  tabId: number | null,
  settings: QueueSettings,
): Promise<{ ok: boolean; stats?: RuntimeStats; context?: DiscordContextInfo; error?: string }> {
  if (!isExtensionRuntime() || tabId === null) {
    return { ok: false, error: 'Open Discord in this browser tab to start watching.' };
  }
  try {
    const res = await chrome.tabs.sendMessage(tabId, {
      type: 'G1AX_START',
      settings,
    } satisfies ExtensionMessage);
    return { ok: Boolean(res?.ok), stats: res?.stats, context: res?.context };
  } catch {
    return { ok: false, error: 'Refresh the Discord tab once to connect the watcher.' };
  }
}

export async function stopWatching(
  tabId: number | null,
  fallbackStats?: RuntimeStats,
): Promise<{ ok: boolean; stats: RuntimeStats; context?: DiscordContextInfo }> {
  const stoppedStats: RuntimeStats = {
    ...(fallbackStats || INITIAL_STATS),
    isRunning: false,
    alarmActive: false,
    activityLevel: 0,
    stoppedReason: 'Stopped by user',
  };

  if (isExtensionRuntime()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.stats]: stoppedStats }).catch(() => {});
    chrome.runtime
      .sendMessage({ type: 'G1AX_BADGE_UPDATE', isRunning: false, clicks: 0 } satisfies ExtensionMessage)
      .catch(() => {});
  }

  if (!isExtensionRuntime()) {
    return { ok: true, stats: stoppedStats };
  }

  // Stop the active tab AND any other open Discord tabs so the floating overlay never stays stuck on "On".
  let latestContext: DiscordContextInfo | undefined;
  const tabIds = new Set<number>();
  if (tabId !== null) tabIds.add(tabId);
  try {
    const discordTabs = await chrome.tabs.query({
      url: ['https://discord.com/*', 'https://ptb.discord.com/*', 'https://canary.discord.com/*'],
    });
    for (const t of discordTabs) {
      if (typeof t.id === 'number') tabIds.add(t.id);
    }
  } catch {
    // ignore
  }

  let resolvedStats = stoppedStats;
  for (const id of tabIds) {
    try {
      const res = await chrome.tabs.sendMessage(id, {
        type: 'G1AX_STOP',
        reason: 'Stopped by user',
      } satisfies ExtensionMessage);
      if (id === tabId && res?.stats) {
        resolvedStats = { ...res.stats, isRunning: false, alarmActive: false, activityLevel: 0 };
        latestContext = res.context;
      }
    } catch {
      // Tab may not have content script loaded yet.
    }
  }

  return { ok: true, stats: resolvedStats, context: latestContext };
}

export async function silenceAlarm(tabId: number | null): Promise<void> {
  if (!isExtensionRuntime()) return;
  try {
    const stored = await chrome.storage.local.get([STORAGE_KEYS.stats]);
    const current = (stored[STORAGE_KEYS.stats] as Partial<RuntimeStats> | undefined) || INITIAL_STATS;
    await chrome.storage.local.set({
      [STORAGE_KEYS.stats]: { ...INITIAL_STATS, ...current, alarmActive: false },
    });
  } catch {
    // ignore
  }
  if (tabId !== null) {
    try {
      await chrome.tabs.sendMessage(tabId, { type: 'G1AX_SILENCE_ALARM' } satisfies ExtensionMessage);
    } catch {
      // ignore
    }
  }
}

export async function runScanNow(
  tabId: number | null,
): Promise<{ ok: boolean; matches: number; labels: string[]; logs?: LogEntry[]; stats?: RuntimeStats; error?: string }> {
  if (!isExtensionRuntime() || tabId === null) {
    return { ok: false, matches: 0, labels: [], error: 'Open Discord to run a live scan.' };
  }
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: 'G1AX_SCAN_NOW' } satisfies ExtensionMessage);
    if (!res?.ok) return { ok: false, matches: 0, labels: [], error: 'Scan failed.' };
    return { ok: true, matches: res.matches, labels: res.labels, logs: res.logs, stats: res.stats };
  } catch {
    return { ok: false, matches: 0, labels: [], error: 'Refresh the Discord tab to scan.' };
  }
}

export async function clearLogs(tabId: number | null): Promise<void> {
  if (!isExtensionRuntime()) return;
  await chrome.storage.local.set({ [STORAGE_KEYS.logs]: [] });
  if (tabId !== null) {
    try {
      await chrome.tabs.sendMessage(tabId, { type: 'G1AX_CLEAR_LOGS' } satisfies ExtensionMessage);
    } catch {
      // ignore
    }
  }
}

export async function resetStats(tabId: number | null): Promise<RuntimeStats> {
  if (!isExtensionRuntime()) return INITIAL_STATS;
  await chrome.storage.local.set({ [STORAGE_KEYS.stats]: INITIAL_STATS });
  if (tabId !== null) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, { type: 'G1AX_RESET_STATS' } satisfies ExtensionMessage);
      if (res?.stats) return res.stats;
    } catch {
      // ignore
    }
  }
  return INITIAL_STATS;
}

export function openExternalUrl(url: string): void {
  if (isExtensionRuntime() && chrome.tabs?.create) {
    chrome.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export async function sendTestEmail(
  settings: QueueSettings,
  channelName: string | null,
): Promise<{ ok: boolean; message?: string; error?: string }> {
  const key = (settings.web3FormsKey || DEFAULT_WEB3FORMS_KEY).trim();
  const webhook = (settings.discordWebhookUrl || '').trim();
  if (!key && !webhook) {
    return { ok: false, error: 'Enter a Web3Forms access key or Discord webhook URL.' };
  }
  if (!isExtensionRuntime()) {
    return { ok: false, error: 'Load dist/ in Chrome to send Web3Forms test emails.' };
  }
  try {
    const res = await chrome.runtime.sendMessage({
      type: 'G1AX_SEND_EMAIL_ALERT',
      label: settings.targetLabels[0] || 'Join Queue',
      channelName: channelName || 'Test Channel',
      latencyMs: 0.42,
      engineMode: settings.engineMode,
      isTest: true,
      overrideKey: key,
      overrideEmail: settings.alertEmail.trim(),
      overrideWebhook: webhook,
    } satisfies ExtensionMessage);
    if (!res) return { ok: false, error: 'No response from background worker.' };
    return res as { ok: boolean; message?: string; error?: string };
  } catch {
    return { ok: false, error: 'Could not reach background worker. Reload the extension.' };
  }
}
