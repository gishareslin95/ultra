import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, PlugZap, Radio, Timer } from 'lucide-react';
import { BackgroundEffects } from './components/BackgroundEffects';
import { BootScreen } from './components/BootScreen';
import { ChartsSection } from './components/ChartsSection';
import { ConfigModal } from './components/ConfigModal';
import { FeedLogTable } from './components/FeedLogTable';
import { Header } from './components/Header';
import { SensorCards } from './components/SensorCards';
import { useThingSpeak } from './hooks/useThingSpeak';
import type { CustomCredentials, DashboardPreferences } from './types/telemetry';

const PREFS_STORAGE_KEY = 'esp32_monitor_prefs_v1';

const DEFAULT_PREFS: DashboardPreferences = {
  customChannelId: '',
  gasThreshold: 1800,
  radarMaxCm: 200,
  ldrMaxRaw: 4095,
  onlineWindowSec: 120,
  resultsCount: 20,
};

function loadPreferences(): DashboardPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;
    return {
      customChannelId: typeof parsed.customChannelId === 'string' && /^\d{0,12}$/.test(parsed.customChannelId)
        ? parsed.customChannelId
        : '',
      gasThreshold:
        typeof parsed.gasThreshold === 'number' && parsed.gasThreshold >= 1 && parsed.gasThreshold <= 10000
          ? Math.round(parsed.gasThreshold)
          : DEFAULT_PREFS.gasThreshold,
      radarMaxCm:
        typeof parsed.radarMaxCm === 'number' && parsed.radarMaxCm >= 20 && parsed.radarMaxCm <= 500
          ? Math.round(parsed.radarMaxCm)
          : DEFAULT_PREFS.radarMaxCm,
      ldrMaxRaw: parsed.ldrMaxRaw === 1023 ? 1023 : 4095,
      onlineWindowSec:
        typeof parsed.onlineWindowSec === 'number' && parsed.onlineWindowSec >= 15 && parsed.onlineWindowSec <= 3600
          ? Math.round(parsed.onlineWindowSec)
          : DEFAULT_PREFS.onlineWindowSec,
      resultsCount: [20, 40, 60].includes(Number(parsed.resultsCount))
        ? Number(parsed.resultsCount)
        : 20,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [configOpen, setConfigOpen] = useState(false);
  const [preferences, setPreferences] = useState<DashboardPreferences>(() => loadPreferences());
  // Read API key lives strictly in React memory and is never persisted to localStorage
  const [customCredentials, setCustomCredentials] = useState<CustomCredentials | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota issues
    }
  }, [preferences]);

  const handleBootComplete = useCallback(() => {
    setBooting(false);
  }, []);

  const {
    serverStatus,
    channel,
    readings,
    latestReading,
    latestValidValues,
    cloudStatus,
    esp32Status,
    activeSource,
    errorMessage,
    lastFetchedAt,
    latestAgeLabel,
    isRefreshing,
    secondsUntilRefresh,
    refreshIntervalSec,
    nowMs,
    refreshNow,
  } = useThingSpeak({
    resultsCount: preferences.resultsCount,
    onlineWindowSec: preferences.onlineWindowSec,
    customCredentials,
  });

  const lastUpdatedText = latestReading?.fullTimeLabel
    ? latestReading.fullTimeLabel
    : lastFetchedAt
    ? new Date(lastFetchedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : 'Awaiting data';

  const isGasAlert =
    latestValidValues.gas.value !== null &&
    latestValidValues.gas.value >= preferences.gasThreshold;

  return (
    <div className="relative min-h-screen bg-[#050505] text-white">
      <BackgroundEffects />
      {booting && <BootScreen onComplete={handleBootComplete} />}

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          cloudStatus={cloudStatus}
          esp32Status={esp32Status}
          nowMs={nowMs}
          isRefreshing={isRefreshing}
          onRefresh={refreshNow}
          onOpenConfig={() => setConfigOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-10 px-4 py-7 sm:px-6 lg:px-8">
          {/* Compact Control Telemetry Ribbon */}
          <div className="cyber-panel flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-[#FF0033]" aria-hidden="true" />
                <span className="text-[#AAAAAA]">Channel:</span>
                <span className="font-mono font-medium text-white">
                  {channel
                    ? `${channel.name} (#${channel.id})`
                    : activeSource === 'env' && serverStatus?.channelIdMasked
                    ? `Server Channel (${serverStatus.channelIdMasked})`
                    : 'Not connected'}
                </span>
              </div>

              <span className="hidden text-[#99001F] sm:inline" aria-hidden="true">
                |
              </span>

              <div className="flex items-center gap-2">
                <span className="text-[#AAAAAA]">Last entry:</span>
                <span className="font-mono text-white tabular-nums">{lastUpdatedText}</span>
                {latestAgeLabel && (
                  <span className="font-mono text-[#FF6685] tabular-nums">({latestAgeLabel})</span>
                )}
              </div>

              {latestReading?.entryId ? (
                <>
                  <span className="hidden text-[#99001F] md:inline" aria-hidden="true">
                    |
                  </span>
                  <div className="hidden items-center gap-1.5 md:flex">
                    <span className="text-[#AAAAAA]">Entry ID:</span>
                    <span className="font-mono text-white tabular-nums">
                      #{latestReading.entryId}
                    </span>
                  </div>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-2.5 font-mono text-xs tabular-nums">
              <Timer className="h-4 w-4 text-[#FF0033]" aria-hidden="true" />
              <span className="text-[#AAAAAA]">Next poll:</span>
              <span className="w-7 text-right font-semibold text-white">
                {secondsUntilRefresh}s
              </span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#1a0d10]">
                <div
                  className="h-full bg-[#FF0033] transition-all duration-700 ease-linear"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, ((refreshIntervalSec - secondsUntilRefresh) / refreshIntervalSec) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Connection Guidance Banner when unconfigured */}
          {cloudStatus === 'unconfigured' && (
            <div className="cyber-card flex flex-col items-start justify-between gap-4 rounded-xl p-5 md:flex-row md:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#FF0033]/55 bg-[#FF0033]/12">
                  <PlugZap className="h-5 w-5 text-[#FF0033]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Connect Your ThingSpeak Channel
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm text-[#AAAAAA]">
                    No fake sensor data is displayed. Add your real{' '}
                    <span className="font-mono text-white">THINGSPEAK_CHANNEL_ID</span> and{' '}
                    <span className="font-mono text-white">THINGSPEAK_READ_API_KEY</span> on the
                    server, or click Configure to connect a channel directly for this session.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfigOpen(true)}
                className="neon-button cursor-pointer rounded-md px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                Connect Channel
              </button>
            </div>
          )}

          {/* Error Banner when ThingSpeak returns an error */}
          {cloudStatus === 'error' && errorMessage && (
            <div
              role="alert"
              className="cyber-card flex flex-col items-start justify-between gap-4 rounded-xl border-[#FF0033] p-5 md:flex-row md:items-center"
            >
              <div className="flex items-start gap-3.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF0033]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    ThingSpeak Connection Error
                  </h2>
                  <p className="mt-1 text-sm text-[#ff8fa3]">{errorMessage}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfigOpen(true)}
                  className="ghost-red-button cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap"
                >
                  Check settings
                </button>
                <button
                  type="button"
                  onClick={refreshNow}
                  className="neon-button cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Retry now
                </button>
              </div>
            </div>
          )}

          {/* Active Gas Warning Banner */}
          {isGasAlert && (
            <div
              role="alert"
              className="cyber-card-alert flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF0033] bg-[#1a0508] px-5 py-3.5"
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#FF0033]" aria-hidden="true" />
                <p className="text-sm font-medium text-white">
                  MQ-2 Gas & Smoke alert: latest raw analog reading{' '}
                  <span className="font-mono font-bold text-[#FF4D6D] tabular-nums">
                    {Math.round(latestValidValues.gas.value!).toLocaleString()}
                  </span>{' '}
                  meets or exceeds your threshold of{' '}
                  <span className="font-mono tabular-nums">
                    {preferences.gasThreshold.toLocaleString()}
                  </span>{' '}
                  raw.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfigOpen(true)}
                className="ghost-red-button cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap"
              >
                Adjust threshold
              </button>
            </div>
          )}

          {/* 5 Large Animated Sensor Cards */}
          <SensorCards
            latestValues={latestValidValues}
            readings={readings}
            gasThreshold={preferences.gasThreshold}
            radarMaxCm={preferences.radarMaxCm}
            ldrMaxRaw={preferences.ldrMaxRaw}
            onConfigureThreshold={() => setConfigOpen(true)}
          />

          {/* 5 Interactive Time-Series Charts */}
          <ChartsSection
            readings={readings}
            gasThreshold={preferences.gasThreshold}
            resultsCount={preferences.resultsCount}
            onResultsCountChange={(count) =>
              setPreferences((prev) => ({ ...prev, resultsCount: count }))
            }
            isConfigured={cloudStatus === 'connected' || cloudStatus === 'error'}
          />

          {/* Raw ThingSpeak Feed Table */}
          <FeedLogTable readings={readings} gasThreshold={preferences.gasThreshold} />
        </main>

        <footer className="mt-8 border-t border-[#99001F]/35 bg-[#050505]/90">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[#888888] sm:px-6 lg:px-8">
            <span>ESP32 Smart Environment Monitoring System · ThingSpeak Cloud REST API</span>
            <span className="font-mono">MQ-2 &amp; LDR values are raw uncalibrated ADC readings</span>
          </div>
        </footer>
      </div>

      <ConfigModal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        preferences={preferences}
        customCredentials={customCredentials}
        serverStatus={serverStatus}
        onSavePreferences={setPreferences}
        onApplyCredentials={setCustomCredentials}
      />
    </div>
  );
}
