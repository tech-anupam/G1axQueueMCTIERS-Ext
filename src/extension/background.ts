import { DEFAULT_SETTINGS, ENGINE_META, EXTENSION_NAME, INITIAL_STATS, parseDiscordUrl, sanitizeSettings, STORAGE_KEYS } from '../shared/defaults';
import type { EngineMode, ExtensionMessage, QueueSettings, RuntimeStats } from '../shared/types';

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const OFFSCREEN_URL = 'offscreen.html';
let lastEmailSentAt = 0;
let creatingOffscreen: Promise<void> | null = null;

async function ensureOffscreenDocument(): Promise<void> {
  if (!chrome.offscreen) return;
  const contexts = await chrome.runtime.getContexts?.({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)],
  });
  if (contexts && contexts.length > 0) return;

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen
    .createDocument({
      url: OFFSCREEN_URL,
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: 'Play queue alert chime and alarm sounds without triggering page autoplay blocks.',
    })
    .finally(() => {
      creatingOffscreen = null;
    });
  await creatingOffscreen;
}

async function playViaOffscreen(
  soundVolume: number,
  variant: 'join' | 'dry' | 'start',
  soundPack: 'mctiers-alarm' | 'crisp-chime' | 'radar-ping',
): Promise<void> {
  try {
    await ensureOffscreenDocument();
    await chrome.runtime.sendMessage({
      type: 'G1AX_OFFSCREEN_PLAY',
      soundVolume,
      variant,
      soundPack,
    } satisfies ExtensionMessage);
  } catch {
    // Ignore if offscreen API is unavailable.
  }
}

async function sendDiscordWebhook(
  webhookUrl: string,
  payload: {
    label: string;
    channelName: string;
    formattedLatency: string;
    engineLabel: string;
    timestamp: string;
    isTest?: boolean;
  },
): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const parsed = new URL(webhookUrl);
    if (!parsed.hostname.endsWith('discord.com') && !parsed.hostname.endsWith('discordapp.com')) {
      return { ok: false, error: 'Webhook URL must be a discord.com webhook link.' };
    }
  } catch {
    return { ok: false, error: 'Invalid webhook URL.' };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: EXTENSION_NAME,
        content: payload.isTest
          ? `**[Test]** ${EXTENSION_NAME} webhook alert connected.`
          : `@everyone **Queue clicked!** \`${payload.label}\` in **${payload.channelName}** (${payload.formattedLatency})`,
        embeds: [
          {
            title: payload.isTest ? 'Test Alert Connected' : `Queue Joined: ${payload.label}`,
            color: payload.isTest ? 0x4e46dc : 0x1f7f77,
            fields: [
              { name: 'Button', value: payload.label, inline: true },
              { name: 'Channel', value: payload.channelName, inline: true },
              { name: 'Reaction', value: payload.formattedLatency, inline: true },
              { name: 'Engine', value: payload.engineLabel, inline: true },
            ],
            footer: { text: `${EXTENSION_NAME} • ${payload.timestamp}` },
          },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `Discord webhook returned HTTP ${res.status}.` };
    }
    return { ok: true, message: payload.isTest ? 'Test alert sent to Discord webhook.' : 'Webhook alert sent.' };
  } catch {
    return { ok: false, error: 'Network error reaching Discord webhook.' };
  }
}

async function sendWeb3FormsEmail(payload: {
  label: string;
  channelName: string;
  latencyMs: number;
  engineMode: EngineMode;
  isTest?: boolean;
  overrideKey?: string;
  overrideEmail?: string;
  overrideWebhook?: string;
}): Promise<{ ok: boolean; skipped?: boolean; message?: string; error?: string }> {
  const stored = await chrome.storage.local.get([STORAGE_KEYS.settings]);
  const settings = sanitizeSettings((stored[STORAGE_KEYS.settings] as Partial<QueueSettings> | undefined) || DEFAULT_SETTINGS);

  const formattedLatency =
    payload.latencyMs < 1 ? `${payload.latencyMs.toFixed(2)} ms` : `${payload.latencyMs.toFixed(1)} ms`;
  const engineLabel = ENGINE_META[payload.engineMode]?.label || payload.engineMode;
  const timestamp = new Date().toLocaleString();

  if (!payload.isTest && settings.emailCooldownSec > 0) {
    const now = Date.now();
    if (now - lastEmailSentAt < settings.emailCooldownSec * 1000) {
      return { ok: true, skipped: true, message: 'Skipped inside alert cooldown.' };
    }
  }

  const webhookUrl = (payload.overrideWebhook ?? settings.discordWebhookUrl).trim();
  const accessKey = (payload.overrideKey ?? settings.web3FormsKey).trim();

  // If user configured a Discord webhook, fire it too (zero Cloudflare blocking!).
  let webhookResult: { ok: boolean; message?: string; error?: string } | null = null;
  if (webhookUrl) {
    webhookResult = await sendDiscordWebhook(webhookUrl, {
      label: payload.label,
      channelName: payload.channelName,
      formattedLatency,
      engineLabel,
      timestamp,
      isTest: payload.isTest,
    });
  }

  if (!accessKey) {
    if (webhookResult) return webhookResult;
    return { ok: false, error: 'Missing Web3Forms access key.' };
  }

  const replyEmail = (payload.overrideEmail ?? settings.alertEmail).trim();
  const subject = payload.isTest
    ? `[Test] ${EXTENSION_NAME} email alert working`
    : `Queue joined: "${payload.label}" — ${payload.channelName}`;

  const messageLines = payload.isTest
    ? [
        `This is a test email alert from ${EXTENSION_NAME}.`,
        'Your Web3Forms integration is connected and ready to notify you when a queue button is clicked.',
        `Time: ${timestamp}`,
      ]
    : [
        `Button clicked: ${payload.label}`,
        `Channel: ${payload.channelName}`,
        `Reaction latency: ${formattedLatency}`,
        `Engine: ${engineLabel}`,
        `Time: ${timestamp}`,
      ];

  const body: Record<string, string> = {
    access_key: accessKey,
    subject,
    from_name: EXTENSION_NAME,
    button_label: payload.label,
    channel: payload.channelName,
    latency: formattedLatency,
    engine: engineLabel,
    message: messageLines.join('\n'),
  };
  if (replyEmail) {
    body.email = replyEmail;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const contentType = response.headers.get('content-type') || '';
    const rawText = await response.text();
    let data: { success?: boolean; message?: string } | null = null;
    if (contentType.includes('application/json')) {
      try {
        data = JSON.parse(rawText) as { success?: boolean; message?: string };
      } catch {
        data = null;
      }
    }

    if (!response.ok || data?.success === false) {
      const isCloudflareBlock =
        response.status === 403 && (contentType.includes('text/html') || rawText.includes('Just a moment'));
      const errMsg = isCloudflareBlock
        ? 'Web3Forms blocked this extension request (HTTP 403 Cloudflare challenge). Use the Discord Webhook URL below for instant delivery.'
        : data?.message || `Web3Forms error (HTTP ${response.status}).`;
      if (webhookResult?.ok) {
        if (!payload.isTest) lastEmailSentAt = Date.now();
        return {
          ok: true,
          message: `Discord webhook sent (note: ${isCloudflareBlock ? 'Web3Forms returned Cloudflare 403' : errMsg}).`,
        };
      }
      return { ok: false, error: errMsg };
    }

    if (!payload.isTest) {
      lastEmailSentAt = Date.now();
    }
    return {
      ok: true,
      message: webhookResult?.ok
        ? 'Email + Discord webhook sent.'
        : payload.isTest
          ? 'Test email sent via Web3Forms.'
          : 'Email alert sent.',
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    if (webhookResult?.ok) {
      if (!payload.isTest) lastEmailSentAt = Date.now();
      return { ok: true, message: 'Discord webhook sent (Web3Forms timed out/unreachable).' };
    }
    return {
      ok: false,
      error: isAbort ? 'Web3Forms request timed out.' : 'Network error reaching Web3Forms.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

const COLOR_ICON_PATHS = {
  16: 'icons/icon-16.png',
  32: 'icons/icon-32.png',
  48: 'icons/icon-48.png',
  128: 'icons/icon-128.png',
};

const GRAY_ICON_PATHS = {
  16: 'icons/icon-gray-16.png',
  32: 'icons/icon-gray-32.png',
  48: 'icons/icon-gray-48.png',
  128: 'icons/icon-gray-128.png',
};

function applyTabIndicator(tabId: number | undefined, isDiscord: boolean, isRunning: boolean, clicks: number): void {
  const scope = typeof tabId === 'number' ? { tabId } : {};
  if (!isDiscord) {
    chrome.action.setIcon({ ...scope, path: GRAY_ICON_PATHS }).catch(() => {});
    chrome.action.setBadgeText({ ...scope, text: '' }).catch(() => {});
    chrome.action.setTitle({ ...scope, title: `${EXTENSION_NAME} (Discord tabs only)` }).catch(() => {});
    return;
  }

  chrome.action.setIcon({ ...scope, path: COLOR_ICON_PATHS }).catch(() => {});
  if (isRunning) {
    const label = clicks > 0 ? String(Math.min(clicks, 999)) : 'ON';
    chrome.action.setBadgeText({ ...scope, text: label }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ ...scope, color: '#1F7F77' }).catch(() => {});
    chrome.action.setBadgeTextColor({ ...scope, color: '#FFFFFF' }).catch(() => {});
    chrome.action.setTitle({ ...scope, title: `${EXTENSION_NAME} - Watching this Discord tab` }).catch(() => {});
  } else {
    chrome.action.setBadgeText({ ...scope, text: '•' }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ ...scope, color: '#4E46DC' }).catch(() => {});
    chrome.action.setBadgeTextColor({ ...scope, color: '#FFFFFF' }).catch(() => {});
    chrome.action.setTitle({ ...scope, title: `${EXTENSION_NAME} - Active on this Discord tab (Idle)` }).catch(() => {});
  }
}

function setBadge(isRunning: boolean, clicks: number, tabId?: number): void {
  applyTabIndicator(tabId, true, isRunning, clicks);
}

async function syncTabVisual(tabId: number, url?: string): Promise<void> {
  try {
    const resolvedUrl = url ?? (await chrome.tabs.get(tabId)).url;
    const isDiscord = parseDiscordUrl(resolvedUrl).isDiscord;
    if (!isDiscord) {
      applyTabIndicator(tabId, false, false, 0);
      return;
    }
    const stored = await chrome.storage.local.get([STORAGE_KEYS.stats]);
    const stats = stored[STORAGE_KEYS.stats] as Partial<RuntimeStats> | undefined;
    applyTabIndicator(tabId, true, Boolean(stats?.isRunning), stats?.sessionClicks ?? 0);
  } catch {
    // Tab closed or inaccessible.
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get([STORAGE_KEYS.settings, STORAGE_KEYS.stats, STORAGE_KEYS.logs]);
  const updates: Record<string, unknown> = {};
  if (!existing[STORAGE_KEYS.settings]) {
    updates[STORAGE_KEYS.settings] = DEFAULT_SETTINGS;
  }
  if (!existing[STORAGE_KEYS.stats]) {
    updates[STORAGE_KEYS.stats] = INITIAL_STATS;
  }
  if (!existing[STORAGE_KEYS.logs]) {
    updates[STORAGE_KEYS.logs] = [];
  }
  if (Object.keys(updates).length > 0) {
    await chrome.storage.local.set(updates);
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (typeof activeTab?.id === 'number') {
    void syncTabVisual(activeTab.id, activeTab.url);
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  void syncTabVisual(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    void syncTabVisual(tabId, changeInfo.url ?? tab.url);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-queue-watcher') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !parseDiscordUrl(tab.url).isDiscord) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'G1AX_TOGGLE_REQUEST' } satisfies ExtensionMessage);
  } catch {
    // Content script not ready on tab yet.
  }
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (message.type === 'G1AX_BADGE_UPDATE') {
    setBadge(message.isRunning, message.clicks, sender.tab?.id);
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'G1AX_NOTIFY') {
    chrome.notifications.create(`g1ax-${Date.now()}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
      title: message.title,
      message: message.message,
      priority: 2,
    });
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'G1AX_PLAY_SOUND') {
    void playViaOffscreen(message.soundVolume, message.variant, message.soundPack);
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'G1AX_SEND_EMAIL_ALERT') {
    sendWeb3FormsEmail(message).then((result) => sendResponse(result));
    return true;
  }

  if (message.type === 'G1AX_GET_ACTIVE_DISCORD') {
    chrome.tabs
      .query({ active: true, currentWindow: true })
      .then((tabs) => {
        const tab = tabs[0];
        const parsed = parseDiscordUrl(tab?.url);
        sendResponse({
          tabId: tab?.id ?? null,
          url: tab?.url ?? null,
          isDiscord: parsed.isDiscord,
          guildId: parsed.guildId,
          channelId: parsed.channelId,
        });
      })
      .catch(() => {
        sendResponse({ tabId: null, url: null, isDiscord: false, guildId: null, channelId: null });
      });
    return true;
  }

  if (message.type === 'G1AX_STATE_CHANGED') {
    const stats: RuntimeStats = message.stats;
    setBadge(stats.isRunning, stats.sessionClicks, sender.tab?.id);
    sendResponse({ ok: true });
    return false;
  }

  return false;
});

chrome.tabs.onRemoved.addListener(async () => {
  try {
    const tabs = await chrome.tabs.query({
      url: ['https://discord.com/*', 'https://ptb.discord.com/*', 'https://canary.discord.com/*'],
    });
    if (tabs.length === 0) {
      const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (typeof active?.id === 'number') {
        void syncTabVisual(active.id, active.url);
      }
    }
  } catch {
    // ignore
  }
});
