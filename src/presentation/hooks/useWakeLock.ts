import { useCallback, useEffect, useRef, useState } from 'react';

export type WakeLockStatus = 'idle' | 'active' | 'denied' | 'unsupported';

export function useWakeLock(active: boolean): WakeLockStatus {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const [status, setStatus] = useState<WakeLockStatus>('idle');

  const requestLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      setStatus('unsupported');
      return;
    }
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setStatus('active');
      sentinel.addEventListener('release', () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
      });
    } catch {
      setStatus('denied');
    }
  }, []);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current) {
      try {
        await sentinelRef.current.release();
      } catch {
        // Ignore release errors when already released by browser
      }
      sentinelRef.current = null;
    }
    setStatus('idle');
  }, []);

  useEffect(() => {
    if (!active) {
      void releaseLock();
      return;
    }

    void requestLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseLock();
    };
  }, [active, releaseLock, requestLock]);

  return status;
}
