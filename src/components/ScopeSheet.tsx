'use client';

import { useState } from 'react';
import {
  BellRing,
  ChevronLeft,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Hash,
  ListFilter,
  Mail,
  Plus,
  Radio,
  RotateCcw,
  Server,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { DEFAULT_WEB3FORMS_KEY, SCOPE_META, SOUND_META } from '@/shared/defaults';
import { openExternalUrl } from '@/lib/extensionClient';
import type { DiscordContextInfo, OverlayPosition, QueueSettings, ScopeMode, SoundPack } from '@/shared/types';
import { SelectDropdown, type DropdownOption } from './SelectDropdown';

interface ScopeSheetProps {
  settings: QueueSettings;
  context: DiscordContextInfo;
  isRunning: boolean;
  onPatch: (patch: Partial<QueueSettings>) => void;
  onScanNow: () => void;
  onTestSound: () => void;
  onTestEmail: () => Promise<{ ok: boolean; message?: string; error?: string }>;
  onBack: () => void;
}

const SCOPE_OPTIONS: DropdownOption<ScopeMode>[] = [
  {
    value: 'current-channel',
    label: 'Current channel',
    description: SCOPE_META['current-channel'].detail,
    icon: <Hash size={16} strokeWidth={1.9} />,
  },
  {
    value: 'current-guild',
    label: 'Current server',
    description: SCOPE_META['current-guild'].detail,
    icon: <Server size={16} strokeWidth={1.9} />,
  },
  {
    value: 'any',
    label: 'Any Discord channel',
    description: SCOPE_META.any.detail,
    icon: <Globe size={16} strokeWidth={1.9} />,
  },
  {
    value: 'custom-channels',
    label: 'Custom channel IDs',
    description: SCOPE_META['custom-channels'].detail,
    icon: <ListFilter size={16} strokeWidth={1.9} />,
  },
];

const CORNER_ITEMS: { id: OverlayPosition; label: string; short: string }[] = [
  { id: 'top-left', label: 'Top left', short: 'TL' },
  { id: 'top-right', label: 'Top right', short: 'TR' },
  { id: 'bottom-left', label: 'Bottom left', short: 'BL' },
  { id: 'bottom-right', label: 'Bottom right', short: 'BR' },
];

const SOUND_OPTIONS: DropdownOption<SoundPack>[] = [
  {
    value: 'mctiers-alarm',
    label: SOUND_META['mctiers-alarm'].label,
    description: SOUND_META['mctiers-alarm'].detail,
    icon: <BellRing size={16} strokeWidth={1.9} />,
  },
  {
    value: 'crisp-chime',
    label: SOUND_META['crisp-chime'].label,
    description: SOUND_META['crisp-chime'].detail,
    icon: <Sparkles size={16} strokeWidth={1.9} />,
  },
  {
    value: 'radar-ping',
    label: SOUND_META['radar-ping'].label,
    description: SOUND_META['radar-ping'].detail,
    icon: <Radio size={16} strokeWidth={1.9} />,
  },
];

export function ScopeSheet({
  settings,
  context,
  isRunning,
  onPatch,
  onScanNow,
  onTestSound,
  onTestEmail,
  onBack,
}: ScopeSheetProps) {
  const [channelDraft, setChannelDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const isUsingDefaultKey = settings.web3FormsKey.trim() === DEFAULT_WEB3FORMS_KEY;
  const activeCorner = CORNER_ITEMS.find((c) => c.id === settings.overlayPosition) || CORNER_ITEMS[3];

  const handleSendTest = async () => {
    setSendingEmail(true);
    setEmailStatus(null);
    const res = await onTestEmail();
    setSendingEmail(false);
    setEmailStatus({
      ok: res.ok,
      text: res.ok ? res.message || 'Test email sent.' : res.error || 'Failed to send test email.',
    });
  };

  const addChannelId = () => {
    const clean = channelDraft.trim();
    if (!clean) return;
    if (settings.customChannelIds.includes(clean)) {
      setChannelDraft('');
      return;
    }
    onPatch({ customChannelIds: [...settings.customChannelIds, clean] });
    setChannelDraft('');
  };

  const lockCurrent = () => {
    if (!context.channelId) return;
    onPatch({
      scopeMode: 'current-channel',
      lockedChannelId: context.channelId,
      lockedChannelLabel: context.channelName,
      lockedGuildId: context.guildId,
    });
  };

  return (
    <>
      <div className="sheet-header">
        <button type="button" className="sheet-back" onClick={onBack}>
          <ChevronLeft size={16} strokeWidth={2} />
          Back
        </button>
        <span className="sheet-title">Scope & Alerts</span>
        <span className={`sheet-state-pill ${isRunning ? 'live' : ''}`}>
          <span className="sheet-state-dot" aria-hidden="true" />
          {isRunning ? 'Live' : 'Idle'}
        </span>
      </div>

      <div className="sheet-body">
        {/* Scope dropdown card */}
        <div className="field-group">
          <div className="field-label">
            <span>Where to watch</span>
          </div>

          <SelectDropdown
            value={settings.scopeMode}
            options={SCOPE_OPTIONS}
            ariaLabel="Watch scope"
            variant="lavender"
            onChange={(next) => onPatch({ scopeMode: next })}
          />

          {settings.scopeMode === 'current-channel' && (
            <div className="input-row" style={{ alignItems: 'center' }}>
              <div
                className="text-input mono-input"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {context.channelName || settings.lockedChannelLabel || context.channelId || 'No channel detected'}
              </div>
              <button type="button" className="small-btn secondary" onClick={lockCurrent} disabled={!context.channelId}>
                Lock
              </button>
            </div>
          )}

          {settings.scopeMode === 'custom-channels' && (
            <>
              <div className="chip-list">
                {settings.customChannelIds.map((id) => (
                  <span className="chip" key={id}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{id}</span>
                    <button
                      type="button"
                      className="chip-remove"
                      aria-label={`Remove channel ${id}`}
                      onClick={() => onPatch({ customChannelIds: settings.customChannelIds.filter((x) => x !== id) })}
                    >
                      <X size={11} strokeWidth={2.4} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="input-row">
                <input
                  className="text-input mono-input"
                  placeholder="Paste Discord channel ID"
                  value={channelDraft}
                  onChange={(e) => setChannelDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addChannelId();
                    }
                  }}
                />
                <button type="button" className="small-btn" onClick={addChannelId} aria-label="Add channel ID">
                  <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            className="small-btn secondary tinted"
            style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={onScanNow}
          >
            <Crosshair size={14} strokeWidth={1.9} />
            Scan current channel (dry-run)
          </button>
        </div>

        {/* Enhanced Discord Floating Overlay card with visual screen corner picker */}
        <div className="field-group">
          <div className="field-label">
            <span>Discord floating overlay</span>
            <span className={`micro-tag ${settings.overlayEnabled ? 'teal' : ''}`}>
              {settings.overlayEnabled ? activeCorner.label : 'Hidden'}
            </span>
          </div>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.overlayEnabled}
            onClick={() => onPatch({ overlayEnabled: !settings.overlayEnabled })}
          >
            <div>
              <div className="mini-toggle-title">Show pill inside Discord</div>
              <div className="mini-toggle-desc">Draggable Shadow DOM mini controller</div>
            </div>
            <span className={`status-badge ${settings.overlayEnabled ? 'on' : ''}`}>
              {settings.overlayEnabled ? 'On' : 'Off'}
            </span>
          </button>

          {settings.overlayEnabled && (
            <>
              <div className="corner-picker-wrap">
                <div className="screen-preview" role="group" aria-label="Overlay default corner">
                  <div className="screen-bar" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="screen-grid">
                    {CORNER_ITEMS.map((pos) => {
                      const active = settings.overlayPosition === pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          className={`corner-spot ${pos.id} ${active ? 'active' : ''}`}
                          aria-pressed={active}
                          aria-label={`Place overlay at ${pos.label}`}
                          onClick={() => onPatch({ overlayPosition: pos.id })}
                        >
                          <span className="corner-pill" />
                          <span className="corner-label">{pos.short}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="corner-meta">
                  <span className="corner-meta-title">Anchor corner</span>
                  <span className="corner-meta-desc">
                    Click any corner of the Discord window preview. You can still drag the pill freely anytime.
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="mini-toggle"
                aria-pressed={settings.overlayCollapsed}
                onClick={() => onPatch({ overlayCollapsed: !settings.overlayCollapsed })}
              >
                <div>
                  <div className="mini-toggle-title">Compact pill mode</div>
                  <div className="mini-toggle-desc">Start minimized as a tiny rounded pill</div>
                </div>
                <span className={`status-badge ${settings.overlayCollapsed ? 'on' : ''}`}>
                  {settings.overlayCollapsed ? 'On' : 'Off'}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Sound & desktop notifications */}
        <div className="field-group">
          <div className="field-label">
            <span>Sound & notifications</span>
          </div>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.soundEnabled}
            onClick={() => onPatch({ soundEnabled: !settings.soundEnabled })}
          >
            <div>
              <div className="mini-toggle-title">Chime on click</div>
              <div className="mini-toggle-desc">Offline Web Audio cue when queue joins</div>
            </div>
            <span className={`status-badge ${settings.soundEnabled ? 'on' : ''}`}>
              {settings.soundEnabled ? 'On' : 'Off'}
            </span>
          </button>

          {settings.soundEnabled && (
            <>
              <SelectDropdown
                value={settings.soundPack}
                options={SOUND_OPTIONS}
                ariaLabel="Alert sound tone"
                onChange={(pack) => onPatch({ soundPack: pack })}
              />
              <div className="input-row" style={{ alignItems: 'center', gap: 10 }}>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  className="range-input"
                  aria-label="Alert sound volume"
                  value={settings.soundVolume}
                  onChange={(e) => onPatch({ soundVolume: Number(e.target.value) })}
                />
                <button
                  type="button"
                  className="small-btn secondary tinted"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  onClick={onTestSound}
                >
                  <Volume2 size={13} strokeWidth={2} />
                  Test
                </button>
              </div>

              <button
                type="button"
                className="mini-toggle"
                aria-pressed={settings.alarmRepeatEnabled}
                onClick={() => onPatch({ alarmRepeatEnabled: !settings.alarmRepeatEnabled })}
              >
                <div>
                  <div className="mini-toggle-title">Keep hitting alarm sound</div>
                  <div className="mini-toggle-desc">Repeats every {settings.alarmIntervalSec.toFixed(1)}s until you stop or silence</div>
                </div>
                <span className={`status-badge ${settings.alarmRepeatEnabled ? 'on' : ''}`}>
                  {settings.alarmRepeatEnabled ? 'On' : 'Off'}
                </span>
              </button>

              {settings.alarmRepeatEnabled && (
                <div>
                  <label className="field-label" htmlFor="g1ax-alarm-int" style={{ marginBottom: 4 }}>
                    Repeat every (sec)
                    <span className="field-hint">0.5s – 15s</span>
                  </label>
                  <input
                    id="g1ax-alarm-int"
                    type="number"
                    min={0.5}
                    max={15}
                    step={0.1}
                    className="text-input mono-input"
                    style={{ width: '100%' }}
                    value={settings.alarmIntervalSec}
                    onChange={(e) => onPatch({ alarmIntervalSec: Number(e.target.value) || 1.2 })}
                  />
                </div>
              )}
            </>
          )}

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.notificationsEnabled}
            onClick={() => onPatch({ notificationsEnabled: !settings.notificationsEnabled })}
          >
            <div>
              <div className="mini-toggle-title">Desktop notification</div>
              <div className="mini-toggle-desc">System alert with channel & latency</div>
            </div>
            <span className={`status-badge ${settings.notificationsEnabled ? 'on' : ''}`}>
              {settings.notificationsEnabled ? 'On' : 'Off'}
            </span>
          </button>
        </div>

        {/* Web3Forms Email Alert card */}
        <div className="field-group email-card">
          <div className="field-label">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Mail size={13} strokeWidth={2.1} aria-hidden="true" />
              Email alert (Web3Forms)
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {isUsingDefaultKey ? (
                <span className="micro-tag teal">Integrated</span>
              ) : (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setEmailStatus(null);
                    onPatch({ web3FormsKey: DEFAULT_WEB3FORMS_KEY });
                  }}
                >
                  <RotateCcw size={10} strokeWidth={2.2} aria-hidden="true" />
                  Default
                </button>
              )}
              <button type="button" className="link-btn" onClick={() => openExternalUrl('https://web3forms.com')}>
                Get key
                <ExternalLink size={10} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.emailAlertEnabled}
            onClick={() => onPatch({ emailAlertEnabled: !settings.emailAlertEnabled })}
          >
            <div>
              <div className="mini-toggle-title">Email on queue join</div>
              <div className="mini-toggle-desc">Sends button, channel & latency (real clicks only)</div>
            </div>
            <span className={`status-badge ${settings.emailAlertEnabled ? 'on' : ''}`}>
              {settings.emailAlertEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <div>
            <label className="field-label" htmlFor="g1ax-w3f-key" style={{ marginBottom: 4 }}>
              Access key
              <span className="field-hint">Stored locally</span>
            </label>
            <div className="input-row">
              <input
                id="g1ax-w3f-key"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                className="text-input mono-input"
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                value={settings.web3FormsKey}
                onChange={(e) => {
                  setEmailStatus(null);
                  onPatch({ web3FormsKey: e.target.value });
                }}
              />
              <button
                type="button"
                className="small-btn secondary"
                aria-label={showKey ? 'Hide access key' : 'Show access key'}
                onClick={() => setShowKey((prev) => !prev)}
                style={{ width: 34, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                {showKey ? <EyeOff size={14} strokeWidth={1.9} /> : <Eye size={14} strokeWidth={1.9} />}
              </button>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label" htmlFor="g1ax-alert-email" style={{ marginBottom: 4 }}>
                Reply-to (optional)
              </label>
              <input
                id="g1ax-alert-email"
                type="email"
                className="text-input"
                style={{ width: '100%' }}
                placeholder="you@example.com"
                value={settings.alertEmail}
                onChange={(e) => onPatch({ alertEmail: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="g1ax-email-cd" style={{ marginBottom: 4 }}>
                Cooldown (sec)
              </label>
              <input
                id="g1ax-email-cd"
                type="number"
                min={0}
                max={3600}
                className="text-input mono-input"
                style={{ width: '100%' }}
                value={settings.emailCooldownSec}
                onChange={(e) => onPatch({ emailCooldownSec: Number(e.target.value) })}
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="g1ax-webhook" style={{ marginBottom: 4 }}>
              Discord webhook (instant backup)
              <span className="field-hint">Bypasses Cloudflare 403</span>
            </label>
            <input
              id="g1ax-webhook"
              type="url"
              className="text-input mono-input"
              style={{ width: '100%' }}
              placeholder="https://discord.com/api/webhooks/..."
              value={settings.discordWebhookUrl}
              onChange={(e) => {
                setEmailStatus(null);
                onPatch({ discordWebhookUrl: e.target.value });
              }}
            />
          </div>

          <button
            type="button"
            className="small-btn secondary tinted"
            disabled={sendingEmail || (!settings.web3FormsKey.trim() && !settings.discordWebhookUrl.trim())}
            style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={handleSendTest}
          >
            <Mail size={13} strokeWidth={2} />
            {sendingEmail ? 'Sending test alert…' : 'Send test alert'}
          </button>

          {emailStatus && (
            <span className={`inline-feedback ${emailStatus.ok ? 'ok' : 'err'}`} role="status">
              {emailStatus.text}
            </span>
          )}
          {settings.emailAlertEnabled && !settings.web3FormsKey.trim() && !emailStatus && (
            <span className="inline-feedback err">
              Paste your Web3Forms access key above or click Default.
            </span>
          )}
        </div>
      </div>
    </>
  );
}
