import type { QueueSettings } from './types';

export interface CompiledMatcher {
  match: (rawText: string) => boolean;
  isExcluded: (rawText: string) => boolean;
  normalize: (rawText: string) => string;
}

export function normalizeButtonText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function compileMatcher(settings: QueueSettings): CompiledMatcher {
  const cs = settings.caseSensitive;
  const normalize = (raw: string) => {
    const cleaned = normalizeButtonText(raw);
    return cs ? cleaned : cleaned.toLowerCase();
  };

  const normalizedLabels = settings.targetLabels.map(normalize).filter(Boolean);
  const normalizedExcludes = settings.excludeKeywords.map((v) => normalizeButtonText(v).toLowerCase()).filter(Boolean);

  let compiledRegexes: RegExp[] = [];
  if (settings.matchMode === 'regex') {
    compiledRegexes = settings.targetLabels
      .map((pattern) => {
        try {
          return new RegExp(pattern, cs ? '' : 'i');
        } catch {
          return null;
        }
      })
      .filter((r): r is RegExp => r !== null);
  }

  const match = (rawText: string): boolean => {
    const cleaned = normalizeButtonText(rawText);
    if (!cleaned) return false;

    if (settings.matchMode === 'regex') {
      return compiledRegexes.some((rx) => rx.test(cleaned));
    }

    const haystack = cs ? cleaned : cleaned.toLowerCase();
    if (settings.matchMode === 'exact') {
      return normalizedLabels.some((label) => haystack === label);
    }

    return normalizedLabels.some((label) => haystack.includes(label));
  };

  const isExcluded = (rawText: string): boolean => {
    if (normalizedExcludes.length === 0) return false;
    const lowered = normalizeButtonText(rawText).toLowerCase();
    if (!lowered) return false;
    return normalizedExcludes.some((word) => lowered.includes(word));
  };

  return { match, isExcluded, normalize };
}

export function isChannelAllowed(
  settings: QueueSettings,
  guildId: string | null,
  channelId: string | null,
): boolean {
  if (settings.scopeMode === 'any') return true;
  if (settings.scopeMode === 'custom-channels') {
    if (!channelId) return false;
    return settings.customChannelIds.includes(channelId);
  }
  if (settings.scopeMode === 'current-guild') {
    if (!settings.lockedGuildId) return true;
    return guildId === settings.lockedGuildId;
  }
  // current-channel
  if (!settings.lockedChannelId) return true;
  return channelId === settings.lockedChannelId;
}

export function formatLatency(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1) return `${ms.toFixed(2)} ms`;
  if (ms < 100) return `${ms.toFixed(1)} ms`;
  return `${Math.round(ms)} ms`;
}

export function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Never';
  const deltaSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (deltaSec < 5) return 'Just now';
  if (deltaSec < 60) return `${deltaSec}s ago`;
  const min = Math.floor(deltaSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ago`;
}
