import { useEffect, useRef, useState } from "react";

interface UseCountUpOptions {
  durationMs?: number;
  reducedMotion?: boolean;
}

/**
 * Animates a numeric KPI cleanly from 0 (on first viewport entry) to the actual
 * target API value using cubic ease-out. Subsequent live refreshes smoothly
 * interpolate from the previous displayed value without resetting to 0.
 */
export function useCountUp(
  target: number | null,
  enabled: boolean,
  options: UseCountUpOptions = {}
): number | null {
  const { durationMs = 1500, reducedMotion = false } = options;
  const [displayed, setDisplayed] = useState<number | null>(null);
  const currentRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (target === null) {
      setDisplayed(null);
      return;
    }

    if (reducedMotion) {
      currentRef.current = target;
      setDisplayed(target);
      return;
    }

    if (!enabled) {
      setDisplayed(0);
      return;
    }

    const from = currentRef.current;
    const to = target;
    if (from === to) {
      setDisplayed(to);
      return;
    }

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
      const value = Math.round(from + (to - from) * eased);
      currentRef.current = value;
      setDisplayed(value);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        setDisplayed(to);
      }
    };

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [target, enabled, durationMs, reducedMotion]);

  return displayed;
}
