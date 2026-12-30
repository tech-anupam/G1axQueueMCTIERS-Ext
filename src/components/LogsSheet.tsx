'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  Gauge,
  MousePointerClick,
  RotateCcw,
  Search,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { formatLatency, formatRelativeTime } from '@/shared/matcher';
import type { LogEntry, RuntimeStats } from '@/shared/types';

interface LogsSheetProps {
  stats: RuntimeStats;
  logs: LogEntry[];
  onClearLogs: () => void;
  onResetStats: () => void;
  onScanNow: () => void;
  onBack: () => void;
}

type LogFilter = 'all' | 'clicked' | 'matched-dry' | 'skipped';

const PAGE_SIZE = 5;

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function LogsSheet({ stats, logs, onClearLogs, onResetStats, onScanNow, onBack }: LogsSheetProps) {
  const [filter, setFilter] = useState<LogFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    let clicked = 0;
    let dry = 0;
    let skipped = 0;
    for (const entry of logs) {
      if (entry.status === 'clicked' || entry.status === 'alert-sent') clicked += 1;
      else if (entry.status === 'matched-dry') dry += 1;
      else skipped += 1;
    }
    return { all: logs.length, clicked, dry, skipped };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((item) => {
      if (filter === 'clicked' && item.status !== 'clicked' && item.status !== 'alert-sent') return false;
      if (filter === 'matched-dry' && item.status !== 'matched-dry') return false;
      if (filter === 'skipped' && !item.status.startsWith('skipped') && item.status !== 'alert-error') return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.channelName.toLowerCase().includes(q) ||
        (item.reason || '').toLowerCase().includes(q)
      );
    });
  }, [logs, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [filter, query]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const startIdx = (page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(filtered.length, startIdx + PAGE_SIZE);

  const exportJson = () => {
    downloadFile('g1ax-queue-logs.json', JSON.stringify(logs, null, 2), 'application/json');
  };

  const exportCsv = () => {
    const header = 'timestamp,status,label,channel,latency_ms,engine,reason';
    const rows = logs.map((l) =>
      [
        new Date(l.timestamp).toISOString(),
        l.status,
        `"${l.label.replaceAll('"', '""')}"`,
        `"${l.channelName.replaceAll('"', '""')}"`,
        l.latencyMs.toFixed(2),
        l.engineMode,
        `"${(l.reason || '').replaceAll('"', '""')}"`,
      ].join(','),
    );
    downloadFile('g1ax-queue-logs.csv', [header, ...rows].join('\n'), 'text/csv');
  };

  return (
    <>
      <div className="sheet-header">
        <button type="button" className="sheet-back" onClick={onBack}>
          <ChevronLeft size={16} strokeWidth={2} />
          Back
        </button>
        <span className="sheet-title">Activity & Logs</span>
        <span className={`sheet-state-pill ${stats.isRunning ? 'live' : ''}`}>
          <span className="sheet-state-dot" aria-hidden="true" />
          {stats.isRunning ? 'Live' : 'Idle'}
        </span>
      </div>

      <div className="sheet-body">
        {/* Color-coded KPI stat tiles */}
        <div className="stats-strip">
          <div className="stat-tile teal">
            <span className="stat-head">
              <MousePointerClick size={12} strokeWidth={2.2} aria-hidden="true" />
              Clicks
            </span>
            <span className="stat-value">{stats.totalClicks}</span>
          </div>
          <div className="stat-tile indigo">
            <span className="stat-head">
              <Gauge size={12} strokeWidth={2.2} aria-hidden="true" />
              Avg
            </span>
            <span className="stat-value">{formatLatency(stats.avgLatencyMs)}</span>
          </div>
          <div className="stat-tile coral">
            <span className="stat-head">
              <Timer size={12} strokeWidth={2.2} aria-hidden="true" />
              Fastest
            </span>
            <span className="stat-value">{formatLatency(stats.bestLatencyMs)}</span>
          </div>
        </div>

        {/* Search input with icon & clear button */}
        <div className="input-row">
          <div className="search-wrap">
            <Search size={14} strokeWidth={2} className="search-icon" aria-hidden="true" />
            <input
              className="text-input search-input"
              placeholder="Filter by button or channel..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear filter"
                onClick={() => setQuery('')}
              >
                <X size={12} strokeWidth={2.4} />
              </button>
            )}
          </div>
          <button
            type="button"
            className="small-btn secondary"
            style={{ width: 34, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={onResetStats}
            title="Reset counters"
            aria-label="Reset stats counters"
          >
            <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Color-coded filter pills with live counts */}
        <div className="filter-pills" role="tablist" aria-label="Filter logs by status">
          {([
            ['all', 'All', counts.all, 'indigo'],
            ['clicked', 'Clicked', counts.clicked, 'teal'],
            ['matched-dry', 'Dry', counts.dry, 'lavender'],
            ['skipped', 'Skipped', counts.skipped, 'slate'],
          ] as [LogFilter, string, number, string][]).map(([id, label, count, tone]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={`filter-pill ${tone} ${filter === id ? 'active' : ''}`}
              onClick={() => setFilter(id)}
            >
              <span>{label}</span>
              <span className="filter-count">{count}</span>
            </button>
          ))}
        </div>

        {/* Export & clear action strip */}
        <div className="input-row">
          <button
            type="button"
            className="log-action-btn"
            onClick={exportJson}
            disabled={logs.length === 0}
          >
            <Download size={13} strokeWidth={2} />
            JSON
          </button>
          <button
            type="button"
            className="log-action-btn"
            onClick={exportCsv}
            disabled={logs.length === 0}
          >
            <Download size={13} strokeWidth={2} />
            CSV
          </button>
          <button
            type="button"
            className="log-action-btn danger"
            onClick={onClearLogs}
            disabled={logs.length === 0}
          >
            <Trash2 size={13} strokeWidth={2} />
            Clear
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon-circle" aria-hidden="true">
              <Activity size={18} strokeWidth={1.9} />
            </span>
            <span className="empty-title">
              {logs.length === 0 ? 'No recorded events yet' : 'No matching events'}
            </span>
            <span className="empty-desc">
              {logs.length === 0
                ? 'Start watching on a Discord queue channel or run a dry-run scan to capture real reaction latency.'
                : 'Try clearing the search query or switching to the All filter tab.'}
            </span>
            {logs.length === 0 ? (
              <button
                type="button"
                className="small-btn secondary tinted"
                style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={onScanNow}
              >
                <Crosshair size={13} strokeWidth={2} />
                Run dry-run scan
              </button>
            ) : (
              <button
                type="button"
                className="small-btn secondary"
                style={{ marginTop: 4 }}
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="log-list">
              {pageItems.map((entry) => (
                <div className={`log-item ${entry.status}`} key={entry.id}>
                  <div className="log-top">
                    <span className="log-title">{entry.label}</span>
                    <span className={`log-pill ${entry.status}`}>
                      {entry.status === 'clicked'
                        ? 'Clicked'
                        : entry.status === 'matched-dry'
                          ? 'Dry match'
                          : entry.status === 'alert-sent'
                            ? 'Alert sent'
                            : entry.status === 'alert-error'
                              ? 'Alert err'
                              : entry.status === 'skipped-exclude'
                                ? 'Excluded'
                                : 'Cooldown'}
                    </span>
                  </div>
                  <div className="log-meta">
                    <span>
                      {entry.channelName} · {formatRelativeTime(entry.timestamp)}
                    </span>
                    <span className="log-lat">
                      {entry.latencyMs > 0 ? formatLatency(entry.latencyMs) : entry.reason || 'Skipped'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination bar */}
            <div className="pagination-bar" role="navigation" aria-label="Logs pagination">
              <span className="pagination-info">
                {rangeStart}–{rangeEnd} of {filtered.length}
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={page <= 1}
                  aria-label="Previous page"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} strokeWidth={2.2} />
                </button>
                <span className="page-indicator">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  className="page-btn"
                  disabled={page >= totalPages}
                  aria-label="Next page"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <ChevronRight size={14} strokeWidth={2.2} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
