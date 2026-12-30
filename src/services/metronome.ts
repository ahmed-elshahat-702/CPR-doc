import { useEffect, useRef } from 'react';

export function metronomeIntervalMs(ratePerMinute: number): number {
  return 60_000 / ratePerMinute;
}

export type MetronomeParams = {
  enabled: boolean;
  ratePerMinute: number;
  onTick: () => void;
};

/**
 * Self-correcting metronome against the wall clock, so JS timer jitter
 * does not make the cadence drift. It is an audio cue only; clinical
 * timers stay computed from stored event timestamps.
 */
export function useMetronome({ enabled, ratePerMinute, onTick }: MetronomeParams): void {
  const onTickRef = useRef(onTick);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const intervalMs = metronomeIntervalMs(ratePerMinute);
    const anchor = Date.now();
    let tick = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    onTickRef.current();

    const scheduleNext = () => {
      tick += 1;
      const target = anchor + tick * intervalMs;
      timeoutId = setTimeout(() => {
        const now = Date.now();
        while (anchor + (tick + 1) * intervalMs <= now) {
          tick += 1;
        }
        onTickRef.current();
        scheduleNext();
      }, Math.max(0, target - Date.now()));
    };

    scheduleNext();

    return () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    };
  }, [enabled, ratePerMinute]);
}
