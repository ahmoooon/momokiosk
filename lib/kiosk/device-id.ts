const KEY = 'momo.deviceId';

/** Random per-device ID for rate limiting only — never for access. */
export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return 'no-storage';
  }
}
