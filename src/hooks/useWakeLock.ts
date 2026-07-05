import { useEffect } from 'react';

// Keeps the screen awake while `active` is true (spec §9 — phone propped
// up during Play mode). Silently no-ops on browsers without the API.
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    navigator.wakeLock
      .request('screen')
      .then((s) => {
        if (cancelled) {
          s.release();
        } else {
          sentinel = s;
        }
      })
      .catch(() => {
        // wake lock can be denied (e.g. low battery, backgrounded tab) — non-fatal
      });

    return () => {
      cancelled = true;
      sentinel?.release();
    };
  }, [active]);
}
