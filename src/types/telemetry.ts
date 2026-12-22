export interface ThingSpeakChannel {
  id: number;
  name: string;
  description: string;
  field1: string;
  field2: string;
  field3: string;
  field4: string;
  field5: string;
  updated_at: string | null;
  last_entry_id: number | null;
}

export interface ThingSpeakFeedRaw {
  entry_id: number;
  created_at: string | null;
  field1: string | null;
  field2: string | null;
  field3: string | null;
  field4: string | null;
  field5: string | null;
}

export interface ThingSpeakApiResponse {
  configured: boolean;
  source: 'env' | 'custom' | 'none';
  channel: ThingSpeakChannel | null;
  feeds: ThingSpeakFeedRaw[];
  fetchedAt: string;
  error: string | null;
}

export interface ServerThingSpeakStatus {
  configured: boolean;
  source: 'env' | 'none';
  hasServerApiKey: boolean;
  channelIdMasked: string | null;
}

export interface SensorReadingPoint {
  entryId: number;
  createdAt: string | null;
  timestampMs: number | null;
  timeLabel: string;
  fullTimeLabel: string;
  distance: number | null;
  temperature: number | null;
  humidity: number | null;
  light: number | null;
  gas: number | null;
}

export type CloudConnectionStatus = 'connecting' | 'connected' | 'unconfigured' | 'error';
export type Esp32ConnectionStatus = 'online' | 'stale' | 'offline' | 'unknown';

export interface DashboardPreferences {
  customChannelId: string;
  gasThreshold: number;
  radarMaxCm: number;
  ldrMaxRaw: number;
  onlineWindowSec: number;
  resultsCount: number;
}

export interface CustomCredentials {
  channelId: string;
  apiKey: string;
}

export type SensorKey = 'distance' | 'temperature' | 'humidity' | 'light' | 'gas';
