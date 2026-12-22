import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const THINGSPEAK_ORIGIN = 'https://api.thingspeak.com';
const CHANNEL_ID_RE = /^\d{1,12}$/;
const API_KEY_RE = /^[A-Za-z0-9]{0,64}$/;
const DEFAULT_RESULTS = 20;
const MAX_RESULTS = 100;

interface ThingSpeakRawFeed {
  created_at?: string;
  entry_id?: number;
  field1?: string | null;
  field2?: string | null;
  field3?: string | null;
  field4?: string | null;
  field5?: string | null;
  [key: string]: unknown;
}

interface ThingSpeakRawChannel {
  id?: number;
  name?: string;
  description?: string;
  field1?: string;
  field2?: string;
  field3?: string;
  field4?: string;
  field5?: string;
  created_at?: string;
  updated_at?: string;
  last_entry_id?: number;
}

interface ThingSpeakRawResponse {
  channel?: ThingSpeakRawChannel;
  feeds?: ThingSpeakRawFeed[];
}

function parseResultsParam(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_RESULTS;
  return Math.min(MAX_RESULTS, Math.max(1, Math.floor(num)));
}

function maskChannelId(channelId: string): string {
  if (channelId.length <= 3) return '***';
  return `${'*'.repeat(Math.max(0, channelId.length - 3))}${channelId.slice(-3)}`;
}

async function fetchThingSpeakFeeds(
  channelId: string,
  apiKey: string,
  results: number,
  source: 'env' | 'custom'
) {
  if (!CHANNEL_ID_RE.test(channelId)) {
    return {
      status: 400,
      payload: {
        configured: false,
        source,
        channel: null,
        feeds: [],
        fetchedAt: new Date().toISOString(),
        error: 'Channel ID must contain digits only (1 to 12 digits).',
      },
    };
  }

  if (!API_KEY_RE.test(apiKey)) {
    return {
      status: 400,
      payload: {
        configured: false,
        source,
        channel: null,
        feeds: [],
        fetchedAt: new Date().toISOString(),
        error: 'Read API Key may only contain letters and numbers.',
      },
    };
  }

  // Strictly construct URL against the allowlisted ThingSpeak origin
  const targetUrl = new URL(`/channels/${channelId}/feeds.json`, THINGSPEAK_ORIGIN);
  targetUrl.searchParams.set('results', String(results));
  if (apiKey.length > 0) {
    targetUrl.searchParams.set('api_key', apiKey);
  }

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      let message = `ThingSpeak responded with status ${upstream.status}.`;
      if (upstream.status === 404) {
        message = 'ThingSpeak channel not found or is private without a valid Read API Key.';
      } else if (upstream.status === 401 || upstream.status === 403) {
        message = 'Unauthorized access to ThingSpeak channel. Check your Read API Key.';
      } else if (upstream.status === 429) {
        message = 'ThingSpeak rate limit reached. Wait briefly before refreshing.';
      }
      return {
        status: upstream.status,
        payload: {
          configured: true,
          source,
          channel: null,
          feeds: [],
          fetchedAt: new Date().toISOString(),
          error: message,
        },
      };
    }

    const raw = (await upstream.json()) as ThingSpeakRawResponse | -1;

    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.feeds)) {
      return {
        status: 502,
        payload: {
          configured: true,
          source,
          channel: null,
          feeds: [],
          fetchedAt: new Date().toISOString(),
          error: 'ThingSpeak returned an empty or invalid feed payload. Verify Channel ID and Read API Key.',
        },
      };
    }

    const channel = raw.channel
      ? {
          id: raw.channel.id ?? Number(channelId),
          name: typeof raw.channel.name === 'string' ? raw.channel.name : `Channel ${channelId}`,
          description: typeof raw.channel.description === 'string' ? raw.channel.description : '',
          field1: typeof raw.channel.field1 === 'string' ? raw.channel.field1 : 'Ultrasonic Distance (cm)',
          field2: typeof raw.channel.field2 === 'string' ? raw.channel.field2 : 'Temperature (°C)',
          field3: typeof raw.channel.field3 === 'string' ? raw.channel.field3 : 'Humidity (%)',
          field4: typeof raw.channel.field4 === 'string' ? raw.channel.field4 : 'LDR Light Intensity',
          field5: typeof raw.channel.field5 === 'string' ? raw.channel.field5 : 'MQ-2 Gas Sensor Value',
          updated_at: typeof raw.channel.updated_at === 'string' ? raw.channel.updated_at : null,
          last_entry_id: typeof raw.channel.last_entry_id === 'number' ? raw.channel.last_entry_id : null,
        }
      : null;

    const feeds = raw.feeds.map((item) => ({
      entry_id: typeof item.entry_id === 'number' ? item.entry_id : 0,
      created_at: typeof item.created_at === 'string' ? item.created_at : null,
      field1: typeof item.field1 === 'string' ? item.field1 : null,
      field2: typeof item.field2 === 'string' ? item.field2 : null,
      field3: typeof item.field3 === 'string' ? item.field3 : null,
      field4: typeof item.field4 === 'string' ? item.field4 : null,
      field5: typeof item.field5 === 'string' ? item.field5 : null,
    }));

    return {
      status: 200,
      payload: {
        configured: true,
        source,
        channel,
        feeds,
        fetchedAt: new Date().toISOString(),
        error: null,
      },
    };
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      status: isTimeout ? 504 : 502,
      payload: {
        configured: true,
        source,
        channel: null,
        feeds: [],
        fetchedAt: new Date().toISOString(),
        error: isTimeout
          ? 'Timed out while contacting ThingSpeak Cloud.'
          : 'Unable to reach ThingSpeak Cloud from the server.',
      },
    };
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/thingspeak/status', (_req: Request, res: Response) => {
    const envChannelId = (process.env.THINGSPEAK_CHANNEL_ID ?? '').trim();
    const envHasKey = Boolean((process.env.THINGSPEAK_READ_API_KEY ?? '').trim());
    const configured = CHANNEL_ID_RE.test(envChannelId);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured,
      source: configured ? 'env' : 'none',
      hasServerApiKey: configured && envHasKey,
      channelIdMasked: configured ? maskChannelId(envChannelId) : null,
    });
  });

  app.get('/api/thingspeak', async (req: Request, res: Response) => {
    const envChannelId = (process.env.THINGSPEAK_CHANNEL_ID ?? '').trim();
    const envApiKey = (process.env.THINGSPEAK_READ_API_KEY ?? '').trim();
    const results = parseResultsParam(req.query.results);

    res.setHeader('Cache-Control', 'no-store');

    if (!envChannelId) {
      res.json({
        configured: false,
        source: 'none',
        channel: null,
        feeds: [],
        fetchedAt: new Date().toISOString(),
        error: null,
      });
      return;
    }

    const result = await fetchThingSpeakFeeds(envChannelId, envApiKey, results, 'env');
    res.status(result.status).json(result.payload);
  });

  app.post('/api/thingspeak/query', async (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const channelId = typeof body.channelId === 'string' ? body.channelId.trim() : '';
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const results = parseResultsParam(body.results);

    res.setHeader('Cache-Control', 'no-store');

    if (!channelId) {
      res.status(400).json({
        configured: false,
        source: 'custom',
        channel: null,
        feeds: [],
        fetchedAt: new Date().toISOString(),
        error: 'Please enter a valid numeric ThingSpeak Channel ID.',
      });
      return;
    }

    const result = await fetchThingSpeakFeeds(channelId, apiKey, results, 'custom');
    res.status(result.status).json(result.payload);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
