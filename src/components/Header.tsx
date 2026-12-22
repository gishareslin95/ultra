import { Cloud, CloudOff, Cpu, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { CloudConnectionStatus, Esp32ConnectionStatus } from '../types/telemetry';

interface HeaderProps {
  cloudStatus: CloudConnectionStatus;
  esp32Status: Esp32ConnectionStatus;
  nowMs: number;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenConfig: () => void;
}

const CLOUD_LABELS: Record<CloudConnectionStatus, string> = {
  connecting: 'Connecting',
  connected: 'Connected',
  unconfigured: 'Not configured',
  error: 'Error',
};

const ESP32_LABELS: Record<Esp32ConnectionStatus, string> = {
  online: 'Online',
  stale: 'Delayed',
  offline: 'Offline',
  unknown: 'Waiting',
};

export function Header({
  cloudStatus,
  esp32Status,
  nowMs,
  isRefreshing,
  onRefresh,
  onOpenConfig,
}: HeaderProps) {
  const nowDate = new Date(nowMs);
  const dateStr = nowDate.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  const timeStr = nowDate.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const isLive = cloudStatus === 'connected';

  return (
    <header className="sticky top-0 z-30 border-b border-[#99001F]/55 bg-[#050505]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Left: Brand Title */}
        <div className="min-w-0">
          <h1 className="font-display text-base font-bold tracking-[0.06em] text-white sm:text-lg lg:text-xl">
            ESP32 Smart Environment Monitoring System
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#AAAAAA]">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                {isLive && (
                  <span className="live-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#FF0033]" />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    isLive ? 'bg-[#FF0033]' : cloudStatus === 'error' ? 'bg-[#ff6685]' : 'bg-[#666666]'
                  }`}
                />
              </span>
              <span className={isLive ? 'font-medium text-white' : 'text-[#AAAAAA]'}>
                {isLive ? 'Live monitoring' : 'Standby'}
              </span>
            </span>

            <span className="text-[#99001F]" aria-hidden="true">
              ·
            </span>

            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Cpu
                className={`h-3.5 w-3.5 ${
                  esp32Status === 'online' ? 'text-[#FF0033]' : 'text-[#888888]'
                }`}
                aria-hidden="true"
              />
              <span>ESP32:</span>
              <span
                className={`font-medium ${
                  esp32Status === 'online'
                    ? 'text-white'
                    : esp32Status === 'stale'
                    ? 'text-[#FF8FA3]'
                    : 'text-[#AAAAAA]'
                }`}
              >
                {ESP32_LABELS[esp32Status]}
              </span>
            </span>

            <span className="text-[#99001F]" aria-hidden="true">
              ·
            </span>

            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              {cloudStatus === 'connected' ? (
                <Cloud className="h-3.5 w-3.5 text-[#FF0033]" aria-hidden="true" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 text-[#888888]" aria-hidden="true" />
              )}
              <span>ThingSpeak:</span>
              <span
                className={`font-medium ${
                  cloudStatus === 'connected'
                    ? 'text-white'
                    : cloudStatus === 'error'
                    ? 'text-[#FF4D6D]'
                    : 'text-[#AAAAAA]'
                }`}
              >
                {CLOUD_LABELS[cloudStatus]}
              </span>
            </span>
          </div>
        </div>

        {/* Right: Clock + Actions */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden text-right font-mono tabular-nums sm:block">
            <div className="text-sm font-semibold text-white">{timeStr}</div>
            <div className="text-[11px] text-[#AAAAAA]">{dateStr}</div>
          </div>

          <button
            type="button"
            onClick={onOpenConfig}
            className="ghost-red-button inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF4D6D]" aria-hidden="true" />
            <span>Configure</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="neon-button inline-flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold text-white disabled:opacity-70 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    </header>
  );
}
