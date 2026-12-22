import { useEffect, useRef, useState } from 'react';

export function useCountUp(target: number | null, durationMs = 650): number | null {
  const [displayValue, setDisplayValue] = useState<number | null>(target);
  const previousRef = useRef<number | null>(target);

  useEffect(() => {
    if (target === null || !Number.isFinite(target)) {
      previousRef.current = null;
      setDisplayValue(null);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const startValue = previousRef.current;
    previousRef.current = target;

    if (prefersReduced || startValue === null || startValue === target) {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + (target - startValue) * eased;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return displayValue;
}
