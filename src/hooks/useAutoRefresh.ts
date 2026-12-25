import { useEffect, useRef } from 'react';

interface UseAutoRefreshProps {
  onRefresh: () => Promise<void> | void;
  intervalMs?: number;
  enabled?: boolean;
}

export function useAutoRefresh({
  onRefresh,
  intervalMs = 120000,
  enabled = true,
}: UseAutoRefreshProps) {
  const savedCallback = useRef(onRefresh);

  useEffect(() => {
    savedCallback.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled) return;

    const tick = () => {
      if (!document.hidden) {
        savedCallback.current();
      }
    };

    const id = setInterval(tick, intervalMs);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        savedCallback.current();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [intervalMs, enabled]);
}
