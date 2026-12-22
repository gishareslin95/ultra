import { AlertTriangle, CheckCircle2, MinusCircle } from 'lucide-react';
import { useCountUp } from '../hooks/useCountUp';
import type { SensorReadingPoint } from '../types/telemetry';

interface LatestEntryMeta {
  value: number | null;
  timestamp: string | null;
  isLatestEntry: boolean;
}

interface SensorCardsProps {
  latestValues: {
    distance: LatestEntryMeta;
    temperature: LatestEntryMeta;
    humidity: LatestEntryMeta;
    light: LatestEntryMeta;
    gas: LatestEntryMeta;
  };
  readings: SensorReadingPoint[];
  gasThreshold: number;
  radarMaxCm: number;
  ldrMaxRaw: number;
  onConfigureThreshold: () => void;
}

function getPreviousDelta(
  readings: SensorReadingPoint[],
  selector: (r: SensorReadingPoint) => number | null
): number | null {
  const valid: number[] = [];
  for (let i = readings.length - 1; i >= 0 && valid.length < 2; i -= 1) {
    const val = selector(readings[i]);
    if (val !== null) valid.push(val);
  }
  if (valid.length < 2) return null;
  return valid[0] - valid[1];
}

function formatUpdatedTime(iso: string | null): string {
  if (!iso) return 'No reading';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'No reading';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function RadarGraphic({ value, maxCm }: { value: number | null; maxCm: number }) {
  const ratio = value === null ? null : clamp(value / maxCm, 0.08, 0.92);
  const angleRad = (-38 * Math.PI) / 180;
  const targetRadius = ratio !== null ? ratio * 46 : 0;
  const bx = 60 + Math.cos(angleRad) * targetRadius;
  const by = 60 + Math.sin(angleRad) * targetRadius;

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="radarBg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,0,51,0.12)" />
          <stop offset="70%" stopColor="rgba(153,0,31,0.06)" />
          <stop offset="100%" stopColor="rgba(5,5,5,0.9)" />
        </radialGradient>
        <linearGradient id="radarSweepGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,0,51,0.5)" />
          <stop offset="100%" stopColor="rgba(255,0,51,0)" />
        </linearGradient>
        <filter id="redGlowStrong" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="60" cy="60" r="52" fill="url(#radarBg)" stroke="rgba(255,0,51,0.45)" strokeWidth="1.2" />
      <circle cx="60" cy="60" r="39" fill="none" stroke="rgba(255,0,51,0.22)" strokeWidth="0.9" />
      <circle cx="60" cy="60" r="26" fill="none" stroke="rgba(255,0,51,0.2)" strokeWidth="0.9" strokeDasharray="3 3" />
      <circle cx="60" cy="60" r="13" fill="none" stroke="rgba(255,0,51,0.18)" strokeWidth="0.8" />

      <line x1="8" y1="60" x2="112" y2="60" stroke="rgba(255,0,51,0.16)" strokeWidth="0.8" />
      <line x1="60" y1="8" x2="60" y2="112" stroke="rgba(255,0,51,0.16)" strokeWidth="0.8" />

      <g className="radar-sweep-arm">
        <path d="M60 60 L60 8 A52 52 0 0 1 105 34 Z" fill="url(#radarSweepGrad)" />
        <line x1="60" y1="60" x2="60" y2="8" stroke="#FF0033" strokeWidth="1.8" filter="url(#redGlowStrong)" />
      </g>

      {ratio !== null && (
        <g>
          <circle
            cx={bx}
            cy={by}
            r="6.5"
            fill="none"
            stroke="#FF0033"
            strokeWidth="1.2"
            className="radar-blip-ring"
          />
          <circle cx={bx} cy={by} r="3.4" fill="#ff335c" filter="url(#redGlowStrong)" />
        </g>
      )}

      <circle cx="60" cy="60" r="3" fill="#FF0033" />
    </svg>
  );
}

function ThermometerGraphic({ value }: { value: number | null }) {
  // Scale mapped from -10°C to 60°C
  const ratio = value === null ? 0.08 : clamp((value + 10) / 70, 0.06, 1);
  const maxTubeHeight = 62;
  const fillHeight = ratio * maxTubeHeight;
  const fillY = 82 - fillHeight;

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="thermoLiquid" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#99001F" />
          <stop offset="55%" stopColor="#FF0033" />
          <stop offset="100%" stopColor="#ff5c7c" />
        </linearGradient>
        <filter id="thermoGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Tick marks */}
      {[20, 35, 50, 65, 80].map((y, idx) => (
        <g key={y}>
          <line
            x1="72"
            y1={y}
            x2={idx % 2 === 0 ? 84 : 79}
            y2={y}
            stroke={idx % 2 === 0 ? 'rgba(255,0,51,0.65)' : 'rgba(255,0,51,0.32)'}
            strokeWidth="1.2"
          />
        </g>
      ))}
      <text x="88" y="23" fill="#888888" fontSize="8" fontFamily="JetBrains Mono, monospace">60°</text>
      <text x="88" y="53" fill="#888888" fontSize="8" fontFamily="JetBrains Mono, monospace">25°</text>
      <text x="88" y="83" fill="#888888" fontSize="8" fontFamily="JetBrains Mono, monospace">-10°</text>

      {/* Outer glass shell */}
      <rect
        x="48"
        y="14"
        width="20"
        height="72"
        rx="10"
        fill="#0d0d0d"
        stroke="rgba(255,0,51,0.55)"
        strokeWidth="1.5"
      />
      <circle
        cx="58"
        cy="93"
        r="16"
        fill="#0d0d0d"
        stroke="rgba(255,0,51,0.55)"
        strokeWidth="1.5"
      />

      {/* Inner liquid column */}
      <rect
        x="53"
        y={fillY}
        width="10"
        height={fillHeight + 10}
        rx="5"
        fill="url(#thermoLiquid)"
        style={{ transition: 'all 600ms cubic-bezier(0.16, 1, 0.3, 1)', opacity: value === null ? 0.25 : 1 }}
      />
      <circle
        cx="58"
        cy="93"
        r="10.5"
        fill={value === null ? 'rgba(153,0,31,0.35)' : '#FF0033'}
        filter={value === null ? undefined : 'url(#thermoGlow)'}
        className={value === null ? '' : 'thermo-pulse'}
      />
      {/* Specular highlight */}
      <line x1="53" y1="22" x2="53" y2="74" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function HumidityGraphic({ value }: { value: number | null }) {
  const pct = value === null ? 0 : clamp(value, 0, 100);
  // Drop inner bounds approx y=14 to y=104 (height 90)
  const waveY = 104 - (pct / 100) * 82;

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" aria-hidden="true">
      <defs>
        <clipPath id="dropClip">
          <path d="M60 14 C60 14 26 55 26 76 C26 95.3 41.2 108 60 108 C78.8 108 94 95.3 94 76 C94 55 60 14 60 14 Z" />
        </clipPath>
        <linearGradient id="dropFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ff335c" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#cc0029" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#590012" stopOpacity="0.98" />
        </linearGradient>
        <filter id="dropGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Dark shell */}
      <path
        d="M60 14 C60 14 26 55 26 76 C26 95.3 41.2 108 60 108 C78.8 108 94 95.3 94 76 C94 55 60 14 60 14 Z"
        fill="#0d0d0d"
        stroke="rgba(255,0,51,0.58)"
        strokeWidth="1.6"
      />

      {/* Clipped rising water waves */}
      <g clipPath="url(#dropClip)">
        {value !== null ? (
          <g style={{ transform: `translateY(${waveY}px)`, transition: 'transform 650ms cubic-bezier(0.16, 1, 0.3, 1)' }}>
            <path
              className="humidity-wave-back"
              d="M-24 2 Q-12 -6 0 2 T24 2 T48 2 T72 2 T96 2 T120 2 T144 2 T168 2 L168 120 L-24 120 Z"
              fill="rgba(153,0,31,0.6)"
            />
            <path
              className="humidity-wave-front"
              d="M-24 5 Q-12 12 0 5 T24 5 T48 5 T72 5 T96 5 T120 5 T144 5 T168 5 L168 120 L-24 120 Z"
              fill="url(#dropFillGrad)"
            />
          </g>
        ) : (
          <rect x="20" y="96" width="80" height="16" fill="rgba(153,0,31,0.22)" />
        )}
      </g>

      {/* Glass highlight */}
      <path
        d="M44 56 C39 65 38 74 41 84"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="2.4"
        strokeLinecap="round"
        filter="url(#dropGlow)"
      />
    </svg>
  );
}

function LightGraphic({ value, maxRaw }: { value: number | null; maxRaw: number }) {
  const ratio = value === null ? 0.15 : clamp(value / Math.max(1, maxRaw), 0.12, 1);
  const coreOpacity = value === null ? 0.28 : 0.4 + ratio * 0.6;
  const glowRadius = 26 + ratio * 22;

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="sunAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={`rgba(255,51,88,${coreOpacity * 0.9})`} />
          <stop offset="45%" stopColor={`rgba(255,0,51,${coreOpacity * 0.35})`} />
          <stop offset="100%" stopColor="rgba(255,0,51,0)" />
        </radialGradient>
        <radialGradient id="sunCore" cx="40%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#ffccd6" />
          <stop offset="55%" stopColor="#FF0033" />
          <stop offset="100%" stopColor="#99001F" />
        </radialGradient>
      </defs>

      <circle cx="60" cy="60" r={glowRadius} fill="url(#sunAura)" className={value === null ? '' : 'sun-core-pulse'} />

      <g className={value === null ? '' : 'sun-rays-spin'}>
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = i * 30;
          const length = i % 2 === 0 ? 15 : 10;
          return (
            <line
              key={angle}
              x1="60"
              y1={28 - length}
              x2="60"
              y2="29"
              stroke={`rgba(255,${i % 2 === 0 ? '40' : '0'},${i % 2 === 0 ? '77' : '51'},${value === null ? 0.28 : 0.55 + ratio * 0.45})`}
              strokeWidth={i % 2 === 0 ? '2.4' : '1.4'}
              strokeLinecap="round"
              transform={`rotate(${angle} 60 60)`}
            />
          );
        })}
      </g>

      <circle
        cx="60"
        cy="60"
        r="21"
        fill={value === null ? '#16090c' : 'url(#sunCore)'}
        stroke="rgba(255,0,51,0.72)"
        strokeWidth="1.4"
        opacity={value === null ? 0.7 : 1}
      />
      <circle cx="60" cy="60" r="14" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9" strokeDasharray="3 3" />
    </svg>
  );
}

function GasGraphic({ value, isWarning }: { value: number | null; isWarning: boolean }) {
  const strokeColor = isWarning ? '#FF0033' : value === null ? '#555555' : '#cc3355';
  const fillTint = isWarning ? 'rgba(255,0,51,0.38)' : value === null ? 'rgba(120,120,120,0.12)' : 'rgba(255,0,51,0.22)';

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" aria-hidden="true">
      <defs>
        <filter id="smokeGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Animated smoke plumes */}
      <g filter={isWarning ? 'url(#smokeGlow)' : undefined}>
        <path
          className={value === null ? '' : 'smoke-plume-1'}
          d="M44 62 C36 53 40 42 47 36 C51 33 49 26 44 21"
          fill="none"
          stroke={strokeColor}
          strokeWidth={isWarning ? '3.4' : '2.6'}
          strokeLinecap="round"
          opacity={value === null ? 0.2 : 0.85}
        />
        <path
          className={value === null ? '' : 'smoke-plume-2'}
          d="M60 60 C68 50 54 40 62 31 C67 25 63 18 59 14"
          fill="none"
          stroke={strokeColor}
          strokeWidth={isWarning ? '3.8' : '2.8'}
          strokeLinecap="round"
          opacity={value === null ? 0.2 : 0.9}
        />
        <path
          className={value === null ? '' : 'smoke-plume-3'}
          d="M76 62 C84 52 72 44 79 34 C83 29 80 23 76 19"
          fill="none"
          stroke={strokeColor}
          strokeWidth={isWarning ? '3.2' : '2.4'}
          strokeLinecap="round"
          opacity={value === null ? 0.2 : 0.78}
        />
      </g>

      {/* Sensor chamber dome */}
      <path
        d="M28 84 L92 84 C92 68 78 60 60 60 C42 60 28 68 28 84 Z"
        fill={fillTint}
        stroke={isWarning ? '#FF0033' : 'rgba(255,0,51,0.6)'}
        strokeWidth="1.6"
      />
      {/* Mesh grille lines */}
      <line x1="40" y1="68" x2="40" y2="83" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <line x1="50" y1="63" x2="50" y2="83" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <line x1="60" y1="61" x2="60" y2="83" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <line x1="70" y1="63" x2="70" y2="83" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <line x1="80" y1="68" x2="80" y2="83" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <rect
        x="22"
        y="84"
        width="76"
        height="16"
        rx="4"
        fill="#111111"
        stroke={isWarning ? '#FF0033' : 'rgba(153,0,31,0.75)'}
        strokeWidth="1.4"
      />
      <circle cx="34" cy="92" r="2.6" fill={isWarning ? '#FF0033' : value === null ? '#444444' : '#99001F'} />
      <rect x="44" y="90" width="44" height="4" rx="2" fill="rgba(255,0,51,0.28)" />
    </svg>
  );
}

function MeterBar({ ratio, warning = false }: { ratio: number | null; warning?: boolean }) {
  const pct = ratio === null ? 0 : clamp(ratio * 100, 0, 100);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1012]">
      <div
        className={`h-full rounded-full transition-all duration-500 ${
          warning
            ? 'bg-gradient-to-r from-[#99001F] via-[#FF0033] to-[#ff6685] shadow-[0_0_12px_rgba(255,0,51,0.8)]'
            : 'bg-gradient-to-r from-[#660015] via-[#cc0029] to-[#FF0033]'
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function SensorCards({
  latestValues,
  readings,
  gasThreshold,
  radarMaxCm,
  ldrMaxRaw,
  onConfigureThreshold,
}: SensorCardsProps) {
  const animDistance = useCountUp(latestValues.distance.value);
  const animTemp = useCountUp(latestValues.temperature.value);
  const animHumidity = useCountUp(latestValues.humidity.value);
  const animLight = useCountUp(latestValues.light.value);
  const animGas = useCountUp(latestValues.gas.value);

  const distDelta = getPreviousDelta(readings, (r) => r.distance);
  const tempDelta = getPreviousDelta(readings, (r) => r.temperature);
  const humDelta = getPreviousDelta(readings, (r) => r.humidity);
  const lightDelta = getPreviousDelta(readings, (r) => r.light);
  const gasDelta = getPreviousDelta(readings, (r) => r.gas);

  const gasExceeded =
    latestValues.gas.value !== null && latestValues.gas.value >= gasThreshold;

  const formatDelta = (delta: number | null, decimals: number, suffix: string) => {
    if (delta === null) return 'No prior delta';
    const sign = delta > 0 ? '+' : '';
    return `${sign}${delta.toFixed(decimals)}${suffix} vs prev`;
  };

  return (
    <section aria-labelledby="sensor-overview-heading" className="relative">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="sensor-overview-heading"
            className="font-display text-2xl font-semibold tracking-wide text-white"
          >
            Live Sensor Telemetry
          </h2>
          <p className="mt-1 text-sm text-[#AAAAAA]">
            Real-time values mapped directly from ThingSpeak Cloud fields 1–5. Missing readings display as unavailable.
          </p>
        </div>
        <button
          type="button"
          onClick={onConfigureThreshold}
          className="ghost-red-button cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0"
        >
          Threshold: {gasThreshold.toLocaleString()} raw
        </button>
      </div>

      {/* 5 large sensor cards: 3 top / 2 bottom on desktop for balanced industrial layout */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-6">
        {/* Card 1: Ultrasonic Distance */}
        <article className="cyber-card flex flex-col justify-between rounded-xl p-5 xl:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-[#AAAAAA]">Field 1 · HC-SR04</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-white">
                Ultrasonic Distance
              </h3>
            </div>
            <span className="font-mono text-xs text-[#FF4D6D] whitespace-nowrap shrink-0">
              {latestValues.distance.value === null ? 'No signal' : 'Scanning'}
            </span>
          </div>

          <div className="my-5 flex items-center justify-between gap-4">
            <RadarGraphic value={latestValues.distance.value} maxCm={radarMaxCm} />
            <div className="min-w-0 text-right">
              <div className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
                {animDistance !== null ? animDistance.toFixed(1) : '—'}
              </div>
              <div className="mt-1 font-mono text-xs uppercase tracking-wider text-[#AAAAAA]">
                Centimetres (cm)
              </div>
              <div className="mt-2 font-mono text-xs text-[#FF6685] tabular-nums">
                {formatDelta(distDelta, 1, ' cm')}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <MeterBar
              ratio={
                latestValues.distance.value === null
                  ? null
                  : latestValues.distance.value / radarMaxCm
              }
            />
            <div className="flex items-center justify-between text-xs text-[#AAAAAA]">
              <span className="font-mono tabular-nums">Range 0–{radarMaxCm} cm</span>
              <span className="font-mono tabular-nums">
                {formatUpdatedTime(latestValues.distance.timestamp)}
              </span>
            </div>
          </div>
        </article>

        {/* Card 2: Temperature */}
        <article className="cyber-card flex flex-col justify-between rounded-xl p-5 xl:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-[#AAAAAA]">Field 2 · DHT22</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-white">
                Temperature
              </h3>
            </div>
            <span className="font-mono text-xs text-[#FF4D6D] whitespace-nowrap shrink-0">
              {latestValues.temperature.value === null
                ? 'No signal'
                : latestValues.temperature.value >= 38
                ? 'High temp'
                : 'Active'}
            </span>
          </div>

          <div className="my-5 flex items-center justify-between gap-4">
            <ThermometerGraphic value={latestValues.temperature.value} />
            <div className="min-w-0 text-right">
              <div className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
                {animTemp !== null ? animTemp.toFixed(1) : '—'}
              </div>
              <div className="mt-1 font-mono text-xs uppercase tracking-wider text-[#AAAAAA]">
                Celsius (°C)
              </div>
              <div className="mt-2 font-mono text-xs text-[#FF6685] tabular-nums">
                {formatDelta(tempDelta, 1, '°C')}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <MeterBar
              ratio={
                latestValues.temperature.value === null
                  ? null
                  : (latestValues.temperature.value + 10) / 70
              }
              warning={latestValues.temperature.value !== null && latestValues.temperature.value >= 40}
            />
            <div className="flex items-center justify-between text-xs text-[#AAAAAA]">
              <span className="font-mono tabular-nums">Scale −10 to 60 °C</span>
              <span className="font-mono tabular-nums">
                {formatUpdatedTime(latestValues.temperature.timestamp)}
              </span>
            </div>
          </div>
        </article>

        {/* Card 3: Humidity */}
        <article className="cyber-card flex flex-col justify-between rounded-xl p-5 xl:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-[#AAAAAA]">Field 3 · DHT22</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-white">
                Humidity
              </h3>
            </div>
            <span className="font-mono text-xs text-[#FF4D6D] whitespace-nowrap shrink-0">
              {latestValues.humidity.value === null ? 'No signal' : 'Relative'}
            </span>
          </div>

          <div className="my-5 flex items-center justify-between gap-4">
            <HumidityGraphic value={latestValues.humidity.value} />
            <div className="min-w-0 text-right">
              <div className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
                {animHumidity !== null ? animHumidity.toFixed(1) : '—'}
              </div>
              <div className="mt-1 font-mono text-xs uppercase tracking-wider text-[#AAAAAA]">
                Percent (%)
              </div>
              <div className="mt-2 font-mono text-xs text-[#FF6685] tabular-nums">
                {formatDelta(humDelta, 1, '%')}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <MeterBar
              ratio={
                latestValues.humidity.value === null
                  ? null
                  : latestValues.humidity.value / 100
              }
            />
            <div className="flex items-center justify-between text-xs text-[#AAAAAA]">
              <span className="font-mono tabular-nums">Range 0–100% RH</span>
              <span className="font-mono tabular-nums">
                {formatUpdatedTime(latestValues.humidity.timestamp)}
              </span>
            </div>
          </div>
        </article>

        {/* Card 4: Light Intensity */}
        <article className="cyber-card flex flex-col justify-between rounded-xl p-5 xl:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-[#AAAAAA]">Field 4 · LDR</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-white">
                Light Intensity
              </h3>
            </div>
            <span className="font-mono text-xs text-[#FF4D6D] whitespace-nowrap shrink-0">
              {latestValues.light.value === null ? 'No signal' : 'Raw ADC'}
            </span>
          </div>

          <div className="my-5 flex items-center justify-between gap-6">
            <LightGraphic value={latestValues.light.value} maxRaw={ldrMaxRaw} />
            <div className="min-w-0 text-right">
              <div className="font-mono text-5xl font-bold tracking-tight text-white tabular-nums">
                {animLight !== null ? Math.round(animLight).toLocaleString() : '—'}
              </div>
              <div className="mt-1 font-mono text-xs uppercase tracking-wider text-[#AAAAAA]">
                Raw analog value
              </div>
              <div className="mt-2 font-mono text-xs text-[#FF6685] tabular-nums">
                {formatDelta(lightDelta, 0, ' raw')}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <MeterBar
              ratio={
                latestValues.light.value === null
                  ? null
                  : latestValues.light.value / ldrMaxRaw
              }
            />
            <div className="flex items-center justify-between text-xs text-[#AAAAAA]">
              <span className="font-mono tabular-nums">
                Scale 0–{ldrMaxRaw.toLocaleString()} raw
              </span>
              <span className="font-mono tabular-nums">
                {formatUpdatedTime(latestValues.light.timestamp)}
              </span>
            </div>
          </div>
        </article>

        {/* Card 5: Gas and Smoke (MQ-2) */}
        <article
          className={`cyber-card flex flex-col justify-between rounded-xl p-5 xl:col-span-3 ${
            gasExceeded ? 'cyber-card-alert' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-[#AAAAAA]">Field 5 · MQ-2</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-white">
                Gas and Smoke
              </h3>
            </div>
            <div
              className={`flex items-center gap-1.5 font-mono text-xs font-medium whitespace-nowrap shrink-0 ${
                gasExceeded
                  ? 'text-[#FF335C]'
                  : latestValues.gas.value === null
                  ? 'text-[#AAAAAA]'
                  : 'text-[#e5e5e5]'
              }`}
            >
              {gasExceeded ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-[#FF0033]" aria-hidden="true" />
                  <span>Warning</span>
                </>
              ) : latestValues.gas.value === null ? (
                <>
                  <MinusCircle className="h-4 w-4 text-[#777777]" aria-hidden="true" />
                  <span>No signal</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#FF4D6D]" aria-hidden="true" />
                  <span>Normal</span>
                </>
              )}
            </div>
          </div>

          <div className="my-5 flex items-center justify-between gap-6">
            <GasGraphic value={latestValues.gas.value} isWarning={gasExceeded} />
            <div className="min-w-0 text-right">
              <div
                className={`font-mono text-5xl font-bold tracking-tight tabular-nums ${
                  gasExceeded ? 'text-[#FF335C]' : 'text-white'
                }`}
              >
                {animGas !== null ? Math.round(animGas).toLocaleString() : '—'}
              </div>
              <div className="mt-1 font-mono text-xs uppercase tracking-wider text-[#AAAAAA]">
                Raw analog sensor value
              </div>
              <div className="mt-2 font-mono text-xs text-[#FF6685] tabular-nums">
                {formatDelta(gasDelta, 0, ' raw')}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <MeterBar
              ratio={
                latestValues.gas.value === null
                  ? null
                  : latestValues.gas.value / Math.max(gasThreshold * 1.4, ldrMaxRaw)
              }
              warning={gasExceeded}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={gasExceeded ? 'font-medium text-[#FF4D6D]' : 'text-[#AAAAAA]'}>
                {gasExceeded
                  ? `Threshold exceeded (≥ ${gasThreshold.toLocaleString()} raw)`
                  : `Raw sensor value · Not calibrated gas concentration`}
              </span>
              <span className="font-mono text-[#AAAAAA] tabular-nums">
                {formatUpdatedTime(latestValues.gas.timestamp)}
              </span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
