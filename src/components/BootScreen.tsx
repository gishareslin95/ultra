import { useEffect, useState } from 'react';

interface BootScreenProps {
  onComplete: () => void;
}

export function BootScreen({ onComplete }: BootScreenProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onComplete();
      return;
    }

    const fadeTimer = window.setTimeout(() => setFading(true), 680);
    const doneTimer = window.setTimeout(() => onComplete(), 1020);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050505] transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label="Loading monitoring dashboard"
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden="true">
          <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(153,0,31,0.45)" strokeWidth="1.5" />
          <circle
            cx="60"
            cy="60"
            r="34"
            fill="none"
            stroke="rgba(255,0,51,0.35)"
            strokeWidth="1"
            strokeDasharray="6 6"
          />
          <g className="radar-sweep-arm">
            <path
              d="M60 60 L60 12 A48 48 0 0 1 102 36 Z"
              fill="url(#bootSweep)"
            />
            <line x1="60" y1="60" x2="60" y2="12" stroke="#FF0033" strokeWidth="2" />
          </g>
          <circle cx="60" cy="60" r="5" fill="#FF0033" />
          <defs>
            <linearGradient id="bootSweep" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,0,51,0.45)" />
              <stop offset="100%" stopColor="rgba(255,0,51,0)" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <h2 className="mt-5 font-display text-lg font-semibold tracking-[0.14em] text-white">
        ESP32 SMART ENVIRONMENT MONITOR
      </h2>
      <p className="mt-1.5 font-mono text-xs text-[#AAAAAA]">
        Initializing ThingSpeak telemetry interface
      </p>

      <div className="mt-6 h-[3px] w-56 overflow-hidden rounded-full bg-[#1a0a0d]">
        <div className="boot-progress-bar h-full w-full bg-gradient-to-r from-[#99001F] via-[#FF0033] to-[#ff4d6d]" />
      </div>
    </div>
  );
}
