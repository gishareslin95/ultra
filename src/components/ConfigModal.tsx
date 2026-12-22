import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import type {
  CustomCredentials,
  DashboardPreferences,
  ServerThingSpeakStatus,
} from '../types/telemetry';

interface ConfigModalProps {
  open: boolean;
  onClose: () => void;
  preferences: DashboardPreferences;
  customCredentials: CustomCredentials | null;
  serverStatus: ServerThingSpeakStatus | null;
  onSavePreferences: (next: DashboardPreferences) => void;
  onApplyCredentials: (creds: CustomCredentials | null) => void;
}

export function ConfigModal({
  open,
  onClose,
  preferences,
  customCredentials,
  serverStatus,
  onSavePreferences,
  onApplyCredentials,
}: ConfigModalProps) {
  const [channelId, setChannelId] = useState(customCredentials?.channelId ?? preferences.customChannelId);
  const [apiKey, setApiKey] = useState(customCredentials?.apiKey ?? '');
  const [showKey, setShowKey] = useState(false);
  const [gasThreshold, setGasThreshold] = useState(String(preferences.gasThreshold));
  const [radarMaxCm, setRadarMaxCm] = useState(String(preferences.radarMaxCm));
  const [ldrMaxRaw, setLdrMaxRaw] = useState(String(preferences.ldrMaxRaw));
  const [onlineWindowSec, setOnlineWindowSec] = useState(String(preferences.onlineWindowSec));
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setChannelId(customCredentials?.channelId ?? preferences.customChannelId);
    setApiKey(customCredentials?.apiKey ?? '');
    setGasThreshold(String(preferences.gasThreshold));
    setRadarMaxCm(String(preferences.radarMaxCm));
    setLdrMaxRaw(String(preferences.ldrMaxRaw));
    setOnlineWindowSec(String(preferences.onlineWindowSec));
    setFormError(null);
  }, [open, customCredentials, preferences]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanChannel = channelId.trim();
    const cleanKey = apiKey.trim();

    if (cleanChannel && !/^\d{1,12}$/.test(cleanChannel)) {
      setFormError('Channel ID must contain digits only (1–12 digits).');
      return;
    }

    if (cleanKey && !/^[A-Za-z0-9]{1,64}$/.test(cleanKey)) {
      setFormError('Read API Key must contain letters and numbers only.');
      return;
    }

    const parsedGas = Number(gasThreshold);
    const parsedRadar = Number(radarMaxCm);
    const parsedLdr = Number(ldrMaxRaw);
    const parsedOnline = Number(onlineWindowSec);

    if (!Number.isFinite(parsedGas) || parsedGas < 1 || parsedGas > 10000) {
      setFormError('MQ-2 warning threshold must be between 1 and 10,000.');
      return;
    }
    if (!Number.isFinite(parsedRadar) || parsedRadar < 20 || parsedRadar > 500) {
      setFormError('Radar max range must be between 20 and 500 cm.');
      return;
    }
    if (!Number.isFinite(parsedOnline) || parsedOnline < 15 || parsedOnline > 3600) {
      setFormError('ESP32 online timeout must be between 15 and 3600 seconds.');
      return;
    }

    setFormError(null);

    onSavePreferences({
      ...preferences,
      customChannelId: cleanChannel,
      gasThreshold: Math.round(parsedGas),
      radarMaxCm: Math.round(parsedRadar),
      ldrMaxRaw: parsedLdr === 1023 ? 1023 : 4095,
      onlineWindowSec: Math.round(parsedOnline),
    });

    if (cleanChannel) {
      onApplyCredentials({ channelId: cleanChannel, apiKey: cleanKey });
    } else {
      onApplyCredentials(null);
    }

    onClose();
  };

  const handleUseServerEnv = () => {
    setChannelId('');
    setApiKey('');
    setFormError(null);
    onSavePreferences({ ...preferences, customChannelId: '' });
    onApplyCredentials(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="config-modal-title"
      onClick={onClose}
    >
      <div
        className="cyber-card w-full max-w-xl rounded-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#99001F]/40 pb-4">
          <div>
            <h2 id="config-modal-title" className="font-display text-xl font-semibold text-white">
              ThingSpeak & Sensor Settings
            </h2>
            <p className="mt-1 text-xs text-[#AAAAAA]">
              Requests are proxied through the backend server so credentials never ship in browser bundles.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="cursor-pointer rounded-md p-1.5 text-[#AAAAAA] transition-colors hover:bg-[#99001F]/25 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Server status note */}
          <div className="flex items-start gap-3 rounded-lg border border-[#99001F]/45 bg-[#0d0809] p-3.5 text-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF0033]" aria-hidden="true" />
            <div className="space-y-1 text-[#CCCCCC]">
              <p>
                {serverStatus?.configured
                  ? `Server environment channel active (${serverStatus.channelIdMasked})${
                      serverStatus.hasServerApiKey ? ' with server-side Read API Key.' : '.'
                    }`
                  : 'No server-side channel configured yet. Set THINGSPEAK_CHANNEL_ID and THINGSPEAK_READ_API_KEY in your environment for permanent private key storage, or enter a channel below for this session.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ts-channel-id"
                className="mb-1.5 block font-mono text-xs text-[#CCCCCC]"
              >
                Channel ID
              </label>
              <input
                id="ts-channel-id"
                type="text"
                inputMode="numeric"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                placeholder="e.g. 2481920"
                className="w-full rounded-md border border-[#99001F]/60 bg-[#080808] px-3 py-2 font-mono text-sm text-white placeholder-[#666666] focus:border-[#FF0033] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ts-api-key"
                className="mb-1.5 block font-mono text-xs text-[#CCCCCC]"
              >
                Read API Key (optional for public)
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]"
                  aria-hidden="true"
                />
                <input
                  id="ts-api-key"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Session memory only"
                  className="w-full rounded-md border border-[#99001F]/60 bg-[#080808] py-2 pl-9 pr-9 font-mono text-sm text-white placeholder-[#666666] focus:border-[#FF0033] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#888888] hover:text-white"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#888888]">
                Held in memory only; never saved to browser storage.
              </p>
            </div>
          </div>

          <div className="border-t border-[#99001F]/35 pt-4">
            <h3 className="mb-3 font-display text-sm font-semibold text-white">
              Sensor Calibration & Alert Limits
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="gas-threshold"
                  className="mb-1.5 block font-mono text-xs text-[#CCCCCC]"
                >
                  MQ-2 Warning Threshold (raw)
                </label>
                <input
                  id="gas-threshold"
                  type="number"
                  min={1}
                  max={10000}
                  value={gasThreshold}
                  onChange={(e) => setGasThreshold(e.target.value)}
                  className="w-full rounded-md border border-[#99001F]/60 bg-[#080808] px-3 py-2 font-mono text-sm text-white focus:border-[#FF0033] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="radar-max"
                  className="mb-1.5 block font-mono text-xs text-[#CCCCCC]"
                >
                  HC-SR04 Radar Range (cm)
                </label>
                <input
                  id="radar-max"
                  type="number"
                  min={20}
                  max={500}
                  value={radarMaxCm}
                  onChange={(e) => setRadarMaxCm(e.target.value)}
                  className="w-full rounded-md border border-[#99001F]/60 bg-[#080808] px-3 py-2 font-mono text-sm text-white focus:border-[#FF0033] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="ldr-scale"
                  className="mb-1.5 block font-mono text-xs text-[#CCCCCC]"
                >
                  LDR ADC Resolution
                </label>
                <select
                  id="ldr-scale"
                  value={ldrMaxRaw}
                  onChange={(e) => setLdrMaxRaw(e.target.value)}
                  className="w-full rounded-md border border-[#99001F]/60 bg-[#080808] px-3 py-2 font-mono text-sm text-white focus:border-[#FF0033] focus:outline-none"
                >
                  <option value="4095">12-bit ESP32 ADC (0–4095)</option>
                  <option value="1023">10-bit ADC (0–1023)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="online-window"
                  className="mb-1.5 block font-mono text-xs text-[#CCCCCC]"
                >
                  ESP32 Online Window (seconds)
                </label>
                <input
                  id="online-window"
                  type="number"
                  min={15}
                  max={3600}
                  value={onlineWindowSec}
                  onChange={(e) => setOnlineWindowSec(e.target.value)}
                  className="w-full rounded-md border border-[#99001F]/60 bg-[#080808] px-3 py-2 font-mono text-sm text-white focus:border-[#FF0033] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {formError && (
            <p className="rounded-md border border-[#FF0033]/70 bg-[#FF0033]/12 px-3 py-2 text-xs text-[#ff8fa3]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#99001F]/35 pt-4">
            {serverStatus?.configured && customCredentials ? (
              <button
                type="button"
                onClick={handleUseServerEnv}
                className="ghost-red-button cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium text-white"
              >
                Use server default
              </button>
            ) : (
              <span className="text-[11px] text-[#888888]">
                Auto-refresh interval: every 20 seconds
              </span>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="ghost-red-button cursor-pointer rounded-md px-4 py-2 text-xs font-medium text-[#CCCCCC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="neon-button cursor-pointer rounded-md px-4 py-2 text-xs font-semibold text-white"
              >
                Save & Connect
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
