'use client';

import { useState } from 'react';
import { ChevronLeft, Equal, Plus, Radio, SearchCode, Sparkles, Timer, X, Zap } from 'lucide-react';
import type { EngineMode, MatchMode, QueueSettings } from '@/shared/types';
import { ENGINE_META } from '@/shared/defaults';
import { SelectDropdown, type DropdownOption } from './SelectDropdown';

interface TargetsSheetProps {
  settings: QueueSettings;
  isRunning: boolean;
  onPatch: (patch: Partial<QueueSettings>) => void;
  onBack: () => void;
}

const MATCH_OPTIONS: DropdownOption<MatchMode>[] = [
  {
    value: 'contains',
    label: 'Contains text',
    description: 'Matches buttons containing the label anywhere',
    icon: <SearchCode size={16} strokeWidth={1.9} />,
  },
  {
    value: 'exact',
    label: 'Exact match',
    description: 'Button label must match word-for-word',
    icon: <Equal size={16} strokeWidth={1.9} />,
  },
  {
    value: 'regex',
    label: 'Regex pattern',
    description: 'Advanced JavaScript regular expressions',
    icon: <Sparkles size={16} strokeWidth={1.9} />,
  },
];

const ENGINE_OPTIONS: DropdownOption<EngineMode>[] = [
  {
    value: 'observer',
    label: ENGINE_META.observer.label,
    description: ENGINE_META.observer.detail,
    icon: <Zap size={16} strokeWidth={1.9} />,
  },
  {
    value: 'hybrid',
    label: ENGINE_META.hybrid.label,
    description: ENGINE_META.hybrid.detail,
    icon: <Radio size={16} strokeWidth={1.9} />,
  },
  {
    value: 'poll',
    label: ENGINE_META.poll.label,
    description: ENGINE_META.poll.detail,
    icon: <Timer size={16} strokeWidth={1.9} />,
  },
];

const SUGGESTED_LABELS = ['Join Queue', 'Accept', 'Ready', 'Enter Queue'];

export function TargetsSheet({ settings, isRunning, onPatch, onBack }: TargetsSheetProps) {
  const [labelDraft, setLabelDraft] = useState('');
  const [excludeDraft, setExcludeDraft] = useState('');

  const addLabel = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (settings.targetLabels.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      setLabelDraft('');
      return;
    }
    onPatch({ presetId: 'custom', targetLabels: [...settings.targetLabels, clean] });
    setLabelDraft('');
  };

  const removeLabel = (index: number) => {
    if (settings.targetLabels.length <= 1) return;
    const next = settings.targetLabels.filter((_, i) => i !== index);
    onPatch({ presetId: 'custom', targetLabels: next });
  };

  const addExclude = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (settings.excludeKeywords.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      setExcludeDraft('');
      return;
    }
    onPatch({ presetId: 'custom', excludeKeywords: [...settings.excludeKeywords, clean] });
    setExcludeDraft('');
  };

  const removeExclude = (index: number) => {
    const next = settings.excludeKeywords.filter((_, i) => i !== index);
    onPatch({ presetId: 'custom', excludeKeywords: next });
  };

  return (
    <>
      <div className="sheet-header">
        <button type="button" className="sheet-back" onClick={onBack}>
          <ChevronLeft size={16} strokeWidth={2} />
          Back
        </button>
        <span className="sheet-title">Targets & Engine</span>
        <span className={`sheet-state-pill ${isRunning ? 'live' : ''}`}>
          <span className="sheet-state-dot" aria-hidden="true" />
          {isRunning ? 'Live' : 'Idle'}
        </span>
      </div>

      <div className="sheet-body">
        <div className="field-group">
          <div className="field-label">
            <span>Button labels to click</span>
            <span className="field-hint">{settings.targetLabels.length} active</span>
          </div>
          <div className="chip-list">
            {settings.targetLabels.map((label, idx) => (
              <span className="chip" key={`${label}-${idx}`}>
                {label}
                {settings.targetLabels.length > 1 && (
                  <button
                    type="button"
                    className="chip-remove"
                    aria-label={`Remove ${label}`}
                    onClick={() => removeLabel(idx)}
                  >
                    <X size={11} strokeWidth={2.4} />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="input-row">
            <input
              className="text-input"
              placeholder="Add label, e.g. Enter Queue"
              value={labelDraft}
              onChange={(e) => setLabelDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addLabel(labelDraft);
                }
              }}
            />
            <button type="button" className="small-btn" onClick={() => addLabel(labelDraft)}>
              <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
          <div className="chip-list">
            {SUGGESTED_LABELS.filter((s) => !settings.targetLabels.includes(s)).map((sug) => (
              <button
                key={sug}
                type="button"
                className="seg-btn"
                style={{
                  background: '#f2f2f6',
                  padding: '0 9px',
                  height: 24,
                  fontSize: 11,
                }}
                onClick={() => addLabel(sug)}
              >
                + {sug}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Match mode</span>
          </div>
          <SelectDropdown
            value={settings.matchMode}
            options={MATCH_OPTIONS}
            ariaLabel="Match mode"
            onChange={(mode) => onPatch({ presetId: 'custom', matchMode: mode })}
          />
          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.caseSensitive}
            onClick={() => onPatch({ presetId: 'custom', caseSensitive: !settings.caseSensitive })}
          >
            <div>
              <div className="mini-toggle-title">Case sensitive</div>
              <div className="mini-toggle-desc">Match exact capitalization of button text</div>
            </div>
            <span className={`status-badge ${settings.caseSensitive ? 'on' : ''}`}>
              {settings.caseSensitive ? 'On' : 'Off'}
            </span>
          </button>
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Exclude keywords (safety guard)</span>
          </div>
          <div className="chip-list">
            {settings.excludeKeywords.map((word, idx) => (
              <span className="chip exclude" key={`${word}-${idx}`}>
                {word}
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove exclude ${word}`}
                  onClick={() => removeExclude(idx)}
                >
                  <X size={11} strokeWidth={2.4} />
                </button>
              </span>
            ))}
          </div>
          <div className="input-row">
            <input
              className="text-input"
              placeholder="Never click if text contains..."
              value={excludeDraft}
              onChange={(e) => setExcludeDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addExclude(excludeDraft);
                }
              }}
            />
            <button type="button" className="small-btn secondary" onClick={() => addExclude(excludeDraft)}>
              Add
            </button>
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Detection engine</span>
          </div>
          <SelectDropdown
            value={settings.engineMode}
            options={ENGINE_OPTIONS}
            ariaLabel="Detection engine"
            variant="lavender"
            onChange={(mode) => onPatch({ presetId: 'custom', engineMode: mode })}
          />

          <div className="grid-2">
            <div>
              <label className="field-label" htmlFor="g1ax-cooldown" style={{ marginBottom: 4 }}>
                Cooldown (ms)
                <span className="field-hint">0 = instant</span>
              </label>
              <input
                id="g1ax-cooldown"
                type="number"
                min={0}
                max={30000}
                step={10}
                className="text-input mono-input"
                style={{ width: '100%' }}
                value={settings.cooldownMs}
                onChange={(e) => {
                  const val = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                  onPatch({ presetId: 'custom', cooldownMs: Number.isFinite(val) ? val : 0 });
                }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="g1ax-max-clicks" style={{ marginBottom: 4 }}>
                Max clicks
              </label>
              <input
                id="g1ax-max-clicks"
                type="number"
                min={1}
                max={999}
                className="text-input mono-input"
                style={{ width: '100%' }}
                value={settings.maxClicks}
                onChange={(e) => onPatch({ presetId: 'custom', maxClicks: Number(e.target.value) || 1 })}
              />
            </div>
          </div>

          {settings.engineMode === 'poll' && (
            <div>
              <label className="field-label" htmlFor="g1ax-interval" style={{ marginBottom: 4 }}>
                Poll interval (ms)
                <span className="field-hint">0 = fastest allowed</span>
              </label>
              <input
                id="g1ax-interval"
                type="number"
                min={0}
                max={5000}
                className="text-input mono-input"
                style={{ width: '100%' }}
                value={settings.pollIntervalMs}
                onChange={(e) => {
                  const val = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                  onPatch({ presetId: 'custom', pollIntervalMs: Number.isFinite(val) ? val : 0 });
                }}
              />
            </div>
          )}
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Session behavior</span>
          </div>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.autoStopEnabled}
            onClick={() => onPatch({ presetId: 'custom', autoStopEnabled: !settings.autoStopEnabled })}
          >
            <div>
              <div className="mini-toggle-title">Auto-stop on limit</div>
              <div className="mini-toggle-desc">Pause after hitting max clicks ({settings.maxClicks})</div>
            </div>
            <span className={`status-badge ${settings.autoStopEnabled ? 'on' : ''}`}>
              {settings.autoStopEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.onlyNewButtons}
            onClick={() => onPatch({ presetId: 'custom', onlyNewButtons: !settings.onlyNewButtons })}
          >
            <div>
              <div className="mini-toggle-title">Only new buttons</div>
              <div className="mini-toggle-desc">Ignore buttons already visible before Start</div>
            </div>
            <span className={`status-badge ${settings.onlyNewButtons ? 'on' : ''}`}>
              {settings.onlyNewButtons ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.useSyntheticEvents}
            onClick={() => onPatch({ presetId: 'custom', useSyntheticEvents: !settings.useSyntheticEvents })}
          >
            <div>
              <div className="mini-toggle-title">Pointer event sequence</div>
              <div className="mini-toggle-desc">Dispatch pointer/mouse events before click</div>
            </div>
            <span className={`status-badge ${settings.useSyntheticEvents ? 'on' : ''}`}>
              {settings.useSyntheticEvents ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.dryRun}
            onClick={() => onPatch({ presetId: 'custom', dryRun: !settings.dryRun })}
          >
            <div>
              <div className="mini-toggle-title">Dry-run test mode</div>
              <div className="mini-toggle-desc">Outline matches instead of clicking</div>
            </div>
            <span className={`status-badge ${settings.dryRun ? 'dry' : ''}`}>
              {settings.dryRun ? 'Dry' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.autoResume}
            onClick={() => onPatch({ autoResume: !settings.autoResume })}
          >
            <div>
              <div className="mini-toggle-title">Auto-resume on reload</div>
              <div className="mini-toggle-desc">Restart watcher after refreshing Discord</div>
            </div>
            <span className={`status-badge ${settings.autoResume ? 'on' : ''}`}>
              {settings.autoResume ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className="mini-toggle"
            aria-pressed={settings.hotkeyEnabled}
            onClick={() => onPatch({ hotkeyEnabled: !settings.hotkeyEnabled })}
          >
            <div>
              <div className="mini-toggle-title">Hotkey ({settings.hotkeyCombo})</div>
              <div className="mini-toggle-desc">Toggle Start / Stop inside Discord</div>
            </div>
            <span className={`status-badge ${settings.hotkeyEnabled ? 'on' : ''}`}>
              {settings.hotkeyEnabled ? 'On' : 'Off'}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
