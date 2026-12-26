export function triggerHaptic(pattern: number | number[] = 25): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported devices
    }
  }
}
