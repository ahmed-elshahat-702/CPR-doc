import { useEffect, useState } from 'react';

export const TICK_MS = 250;

export function useNow(intervalMs: number = TICK_MS): number {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, intervalMs);

    return () => {
      clearInterval(timer);
    };
  }, [intervalMs]);

  return now;
}
