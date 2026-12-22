import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CloudConnectionStatus,
  CustomCredentials,
  Esp32ConnectionStatus,
  SensorReadingPoint,
  ServerThingSpeakStatus,
  ThingSpeakApiResponse,
  ThingSpeakChannel,
} from '../types/telemetry';

const REFRESH_INTERVAL_SEC = 20;

function parseNumericField(raw: string | null): number | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatTimeLabel(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

function formatFullTimeLabel(iso: string | null): string {
  if (!iso) return 'Unavailable';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unavailable';
  return date.toLocaleString([], {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

interface UseThingSpeakOptions {
  resultsCount: number;
  onlineWindowSec: number;
  customCredentials: CustomCredentials | null;
}

export function useThingSpeak({
  resultsCount,
  onlineWindowSec,
  customCredentials,
}: UseThingSpeakOptions) {
  const [serverStatus, setServerStatus] = useState<ServerThingSpeakStatus | null>(null);
  const [channel, setChannel] = useState<ThingSpeakChannel | null>(null);
  const [readings, setReadings] = useState<SensorReadingPoint[]>([]);
  const [cloudStatus, setCloudStatus] = useState<CloudConnectionStatus>('connecting');
  const [activeSource, setActiveSource] = useState<'env' | 'custom' | 'none'>('none');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(REFRESH_INTERVAL_SEC);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const abortRef = useRef<AbortController | null>(null);

  const loadServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/thingspeak/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as ServerThingSpeakStatus;
      setServerStatus(data);
    } catch {
      // Status check failure is surfaced during main fetch
    }
  }, []);

  const fetchData = useCallback(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRefreshing(true);

      try {
        let response: Response;
        if (customCredentials && customCredentials.channelId.trim()) {
          response = await fetch('/api/thingspeak/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              channelId: customCredentials.channelId.trim(),
              apiKey: customCredentials.apiKey.trim(),
              results: resultsCount,
            }),
            cache: 'no-store',
            signal: controller.signal,
          });
        } else {
          response = await fetch(`/api/thingspeak?results=${encodeURIComponent(String(resultsCount))}`, {
            cache: 'no-store',
            signal: controller.signal,
          });
        }

        const payload = (await response.json()) as ThingSpeakApiResponse;
        setActiveSource(payload.source);
        setLastFetchedAt(payload.fetchedAt ?? new Date().toISOString());

        if (!payload.configured && !payload.error) {
          setChannel(null);
          setReadings([]);
          setErrorMessage(null);
          setCloudStatus('unconfigured');
          return;
        }

        if (!response.ok || payload.error) {
          setCloudStatus('error');
          setErrorMessage(payload.error || 'Failed to retrieve data from ThingSpeak.');
          return;
        }

        const parsed: SensorReadingPoint[] = payload.feeds.map((feed) => {
          const ts = feed.created_at ? Date.parse(feed.created_at) : Number.NaN;
          return {
            entryId: feed.entry_id,
            createdAt: feed.created_at,
            timestampMs: Number.isFinite(ts) ? ts : null,
            timeLabel: formatTimeLabel(feed.created_at),
            fullTimeLabel: formatFullTimeLabel(feed.created_at),
            distance: parseNumericField(feed.field1),
            temperature: parseNumericField(feed.field2),
            humidity: parseNumericField(feed.field3),
            light: parseNumericField(feed.field4),
            gas: parseNumericField(feed.field5),
          };
        });

        setChannel(payload.channel);
        setReadings(parsed);
        setErrorMessage(null);
        setCloudStatus('connected');
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setCloudStatus('error');
        setErrorMessage('Network error while connecting to the telemetry server.');
      } finally {
        if (abortRef.current === controller) {
          setIsRefreshing(false);
          setSecondsUntilRefresh(REFRESH_INTERVAL_SEC);
        }
      }
    },
    [customCredentials, resultsCount]
  );

  useEffect(() => {
    void loadServerStatus();
  }, [loadServerStatus]);

  useEffect(() => {
    void fetchData();
    const pollTimer = window.setInterval(() => {
      void fetchData();
    }, REFRESH_INTERVAL_SEC * 1000);

    return () => {
      window.clearInterval(pollTimer);
      abortRef.current?.abort();
    };
  }, [fetchData]);

  useEffect(() => {
    const tickTimer = window.setInterval(() => {
      setNowMs(Date.now());
      setSecondsUntilRefresh((prev) => (prev > 1 ? prev - 1 : REFRESH_INTERVAL_SEC));
    }, 1000);

    return () => window.clearInterval(tickTimer);
  }, []);

  const latestReading = useMemo<SensorReadingPoint | null>(() => {
    if (readings.length === 0) return null;
    return readings[readings.length - 1];
  }, [readings]);

  const latestValidValues = useMemo(() => {
    const findLatest = (selector: (r: SensorReadingPoint) => number | null) => {
      for (let i = readings.length - 1; i >= 0; i -= 1) {
        const val = selector(readings[i]);
        if (val !== null) {
          return { value: val, timestamp: readings[i].createdAt, isLatestEntry: i === readings.length - 1 };
        }
      }
      return { value: null as number | null, timestamp: null as string | null, isLatestEntry: false };
    };

    return {
      distance: findLatest((r) => r.distance),
      temperature: findLatest((r) => r.temperature),
      humidity: findLatest((r) => r.humidity),
      light: findLatest((r) => r.light),
      gas: findLatest((r) => r.gas),
    };
  }, [readings]);

  const esp32Status = useMemo<Esp32ConnectionStatus>(() => {
    if (cloudStatus !== 'connected' || !latestReading?.timestampMs) {
      return 'unknown';
    }
    const ageSec = (nowMs - latestReading.timestampMs) / 1000;
    if (ageSec <= onlineWindowSec) return 'online';
    if (ageSec <= onlineWindowSec * 3) return 'stale';
    return 'offline';
  }, [cloudStatus, latestReading, nowMs, onlineWindowSec]);

  const latestAgeLabel = useMemo(() => {
    if (!latestReading?.timestampMs) return null;
    const diffSec = Math.max(0, Math.floor((nowMs - latestReading.timestampMs) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ${diffSec % 60}s ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  }, [latestReading, nowMs]);

  return {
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
    refreshIntervalSec: REFRESH_INTERVAL_SEC,
    nowMs,
    refreshNow: () => void fetchData(),
  };
}
