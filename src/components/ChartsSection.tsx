import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SensorKey, SensorReadingPoint } from '../types/telemetry';

interface ChartsSectionProps {
  readings: SensorReadingPoint[];
  gasThreshold: number;
  resultsCount: number;
  onResultsCountChange: (count: number) => void;
  isConfigured: boolean;
}

interface ChartConfig {
  key: SensorKey;
  title: string;
  subtitle: string;
  unit: string;
  decimals: number;
  stroke: string;
  referenceLine?: number;
  referenceLabel?: string;
  note?: string;
}

function computeStats(readings: SensorReadingPoint[], key: SensorKey) {
  const vals = readings.map((r) => r[key]).filter((v): v is number => v !== null && Number.isFinite(v));
  if (vals.length === 0) {
    return { min: null, max: null, avg: null, count: 0 };
  }
  const sum = vals.reduce((acc, n) => acc + n, 0);
  return {
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: sum / vals.length,
    count: vals.length,
  };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number | null; payload?: SensorReadingPoint }>;
  unit: string;
  decimals: number;
  title: string;
}

function TelemetryTooltip({ active, payload, unit, decimals, title }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const value = item.value;
  const row = item.payload;

  return (
    <div className="rounded-lg border border-[#FF0033]/65 bg-[#0a0a0a]/95 px-3.5 py-2.5 shadow-[0_0_24px_rgba(255,0,51,0.28)] backdrop-blur-sm">
      <div className="font-mono text-[11px] text-[#AAAAAA]">{row?.fullTimeLabel ?? '—'}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-display text-xs font-medium text-[#FF6685]">{title}:</span>
        <span className="font-mono text-sm font-bold text-white tabular-nums">
          {value !== null && value !== undefined && Number.isFinite(value)
            ? `${value.toFixed(decimals)} ${unit}`
            : 'Unavailable'}
        </span>
      </div>
      {row?.entryId ? (
        <div className="mt-0.5 font-mono text-[10px] text-[#777777] tabular-nums">
          Entry #{row.entryId}
        </div>
      ) : null}
    </div>
  );
}

function SensorLineChart({
  config,
  readings,
  isConfigured,
}: {
  config: ChartConfig;
  readings: SensorReadingPoint[];
  isConfigured: boolean;
}) {
  const stats = useMemo(() => computeStats(readings, config.key), [readings, config.key]);
  const gradientId = `area-grad-${config.key}`;
  const glowId = `line-glow-${config.key}`;

  return (
    <article className="cyber-panel flex flex-col rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#99001F]/35 pb-3.5">
        <div>
          <p className="font-mono text-xs text-[#AAAAAA]">{config.subtitle}</p>
          <h3 className="mt-0.5 font-display text-lg font-semibold text-white">{config.title}</h3>
        </div>

        <div className="flex items-center gap-4 text-right font-mono text-xs tabular-nums">
          <div>
            <div className="text-[10px] uppercase text-[#888888]">Min</div>
            <div className="text-white">
              {stats.min !== null ? stats.min.toFixed(config.decimals) : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#888888]">Avg</div>
            <div className="text-[#FF4D6D]">
              {stats.avg !== null ? stats.avg.toFixed(config.decimals) : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#888888]">Max</div>
            <div className="text-white">
              {stats.max !== null ? stats.max.toFixed(config.decimals) : '—'}
            </div>
          </div>
        </div>
      </div>

      <div className="relative mt-4 h-64 w-full rounded-lg border border-[#99001F]/30 bg-[#050505] p-2">
        {stats.count === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-[#99001F] to-transparent" />
            <p className="mt-3 font-display text-sm font-medium text-white">
              {isConfigured ? 'No readings returned for this field' : 'Awaiting ThingSpeak connection'}
            </p>
            <p className="mt-1 max-w-xs font-mono text-xs text-[#888888]">
              {isConfigured
                ? 'Confirm the ESP32 is uploading data to this ThingSpeak channel field.'
                : 'Configure a Channel ID to stream live historical chart points.'}
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={readings} margin={{ top: 12, right: 14, left: -12, bottom: 4 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={config.stroke} stopOpacity={0.34} />
                  <stop offset="85%" stopColor="#99001F" stopOpacity={0.04} />
                  <stop offset="100%" stopColor="#050505" stopOpacity={0} />
                </linearGradient>
                <filter id={glowId} x="-10%" y="-20%" width="120%" height="140%">
                  <feGaussianBlur stdDeviation="2.4" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <CartesianGrid
                stroke="rgba(153, 0, 31, 0.24)"
                strokeDasharray="3 4"
                vertical={true}
              />

              <XAxis
                dataKey="timeLabel"
                stroke="#666666"
                tick={{ fill: '#AAAAAA', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(153, 0, 31, 0.45)' }}
                minTickGap={28}
              />

              <YAxis
                stroke="#666666"
                tick={{ fill: '#AAAAAA', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(153, 0, 31, 0.45)' }}
                domain={['auto', 'auto']}
              />

              <Tooltip
                cursor={{ stroke: 'rgba(255, 0, 51, 0.55)', strokeWidth: 1, strokeDasharray: '4 4' }}
                content={
                  <TelemetryTooltip
                    unit={config.unit}
                    decimals={config.decimals}
                    title={config.title}
                  />
                }
              />

              {config.referenceLine !== undefined && (
                <ReferenceLine
                  y={config.referenceLine}
                  stroke="#ff4d6d"
                  strokeDasharray="6 4"
                  strokeWidth={1.5}
                  label={{
                    value: config.referenceLabel ?? `Threshold ${config.referenceLine}`,
                    position: 'insideTopRight',
                    fill: '#ff6685',
                    fontSize: 10,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
              )}

              <Area
                type="monotone"
                dataKey={config.key}
                stroke={config.stroke}
                strokeWidth={2.2}
                fill={`url(#${gradientId})`}
                filter={`url(#${glowId})`}
                connectNulls={false}
                isAnimationActive={true}
                animationDuration={550}
                dot={{ r: 2.5, fill: '#050505', stroke: config.stroke, strokeWidth: 1.5 }}
                activeDot={{ r: 5, fill: '#FF0033', stroke: '#FFFFFF', strokeWidth: 1.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#AAAAAA]">
        <span>{config.note ?? `Unit: ${config.unit}`}</span>
        <span className="font-mono tabular-nums">{stats.count} valid points</span>
      </div>
    </article>
  );
}

export function ChartsSection({
  readings,
  gasThreshold,
  resultsCount,
  onResultsCountChange,
  isConfigured,
}: ChartsSectionProps) {
  const chartConfigs: ChartConfig[] = useMemo(
    () => [
      {
        key: 'distance',
        title: 'Distance vs Time',
        subtitle: 'Field 1 · HC-SR04 Ultrasonic',
        unit: 'cm',
        decimals: 1,
        stroke: '#FF0033',
      },
      {
        key: 'temperature',
        title: 'Temperature vs Time',
        subtitle: 'Field 2 · DHT22 Thermal',
        unit: '°C',
        decimals: 1,
        stroke: '#ff2952',
      },
      {
        key: 'humidity',
        title: 'Humidity vs Time',
        subtitle: 'Field 3 · DHT22 Moisture',
        unit: '%',
        decimals: 1,
        stroke: '#e6002e',
      },
      {
        key: 'light',
        title: 'Light Intensity vs Time',
        subtitle: 'Field 4 · LDR Photoresistor',
        unit: 'raw',
        decimals: 0,
        stroke: '#ff4d6d',
        note: 'Raw analog ADC reading',
      },
      {
        key: 'gas',
        title: 'Gas Sensor Value vs Time',
        subtitle: 'Field 5 · MQ-2 Gas & Smoke',
        unit: 'raw',
        decimals: 0,
        stroke: '#FF0033',
        referenceLine: gasThreshold,
        referenceLabel: `Alert ≥ ${gasThreshold}`,
        note: 'Raw analog value · Not calibrated gas concentration',
      },
    ],
    [gasThreshold]
  );

  return (
    <section id="analytics" aria-labelledby="analytics-heading" className="scroll-mt-24">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="analytics-heading"
            className="font-display text-2xl font-semibold tracking-wide text-white"
          >
            Real-Time Analytics
          </h2>
          <p className="mt-1 text-sm text-[#AAAAAA]">
            Interactive time-series trends built directly from live ThingSpeak feed entries.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#99001F]/50 bg-[#0c0c0c] p-1">
          {[20, 40, 60].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onResultsCountChange(count)}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                resultsCount === count
                  ? 'bg-[#FF0033] text-white shadow-[0_0_14px_rgba(255,0,51,0.45)]'
                  : 'text-[#AAAAAA] hover:text-white'
              }`}
            >
              Last {count}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {chartConfigs.slice(0, 4).map((config) => (
          <SensorLineChart
            key={config.key}
            config={config}
            readings={readings}
            isConfigured={isConfigured}
          />
        ))}
        <div className="lg:col-span-2">
          <SensorLineChart
            config={chartConfigs[4]}
            readings={readings}
            isConfigured={isConfigured}
          />
        </div>
      </div>
    </section>
  );
}
