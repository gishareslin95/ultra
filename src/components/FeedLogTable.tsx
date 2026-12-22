import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { SensorReadingPoint } from '../types/telemetry';

interface FeedLogTableProps {
  readings: SensorReadingPoint[];
  gasThreshold: number;
}

function escapeCsvCell(value: string | number | null): string {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function FeedLogTable({ readings, gasThreshold }: FeedLogTableProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const ordered = [...readings].reverse();
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return ordered;
    return ordered.filter(
      (r) =>
        String(r.entryId).includes(trimmed) ||
        r.fullTimeLabel.toLowerCase().includes(trimmed) ||
        (r.createdAt ?? '').toLowerCase().includes(trimmed)
    );
  }, [readings, query]);

  const handleExportCsv = () => {
    if (readings.length === 0) return;
    const header = [
      'Entry ID',
      'Timestamp (ISO)',
      'Distance (cm)',
      'Temperature (C)',
      'Humidity (%)',
      'Light (raw)',
      'Gas (raw)',
    ].join(',');
    const rows = readings.map((r) =>
      [
        escapeCsvCell(r.entryId),
        escapeCsvCell(r.createdAt),
        escapeCsvCell(r.distance),
        escapeCsvCell(r.temperature),
        escapeCsvCell(r.humidity),
        escapeCsvCell(r.light),
        escapeCsvCell(r.gas),
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `esp32-thingspeak-feeds-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="feed-log" aria-labelledby="feed-log-heading" className="scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="feed-log-heading"
            className="font-display text-2xl font-semibold tracking-wide text-white"
          >
            Recent Cloud Entries
          </h2>
          <p className="mt-1 text-sm text-[#AAAAAA]">
            Raw ThingSpeak records returned by the latest poll.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by entry or time"
              aria-label="Filter recent cloud entries"
              className="w-56 rounded-md border border-[#99001F]/55 bg-[#0d0d0d] py-2 pl-9 pr-3 font-mono text-xs text-white placeholder-[#777777] focus:border-[#FF0033] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={readings.length === 0}
            className="ghost-red-button inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <div className="cyber-panel overflow-hidden rounded-xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#99001F]/50 bg-[#0d0809] font-mono text-[11px] uppercase tracking-wider text-[#AAAAAA]">
                <th className="px-4 py-3 font-medium">Entry</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 text-right font-medium">Distance (cm)</th>
                <th className="px-4 py-3 text-right font-medium">Temp (°C)</th>
                <th className="px-4 py-3 text-right font-medium">Humidity (%)</th>
                <th className="px-4 py-3 text-right font-medium">Light (raw)</th>
                <th className="px-4 py-3 text-right font-medium">Gas (raw)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#99001F]/20 font-mono text-xs tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#888888]">
                    {readings.length === 0
                      ? 'No feed entries loaded yet. Connect a ThingSpeak channel to inspect real-time records.'
                      : 'No entries match your filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const gasAlert = row.gas !== null && row.gas >= gasThreshold;
                  return (
                    <tr
                      key={`${row.entryId}-${row.createdAt ?? 'none'}`}
                      className="transition-colors hover:bg-[#99001F]/12"
                    >
                      <td className="px-4 py-2.5 text-[#AAAAAA]">#{row.entryId}</td>
                      <td className="px-4 py-2.5 text-white">{row.fullTimeLabel}</td>
                      <td className="px-4 py-2.5 text-right text-white">
                        {row.distance !== null ? row.distance.toFixed(1) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-white">
                        {row.temperature !== null ? row.temperature.toFixed(1) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-white">
                        {row.humidity !== null ? row.humidity.toFixed(1) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-white">
                        {row.light !== null ? Math.round(row.light).toLocaleString() : '—'}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right ${
                          gasAlert ? 'font-semibold text-[#FF335C]' : 'text-white'
                        }`}
                      >
                        {row.gas !== null ? Math.round(row.gas).toLocaleString() : '—'}
                        {gasAlert ? ' · Alert' : ''}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
