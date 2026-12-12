/**
 * Direction of the kiosk navigation in flight, set just before navigating and
 * read once by the page that mounts next (KioskPage), which slides in from
 * that side. Plain CSS instead of view transitions: WebKit crashed when the
 * page changed while a view transition was running.
 */
export type NavDirection = 'forward' | 'back';

let pending: { dir: NavDirection; at: number } | null = null;

export function setNavDirection(dir: NavDirection): void {
  pending = { dir, at: Date.now() };
}

/** The direction for a page mounting now; stale entries (a navigation that never happened) are ignored. */
export function takeNavDirection(now = Date.now()): NavDirection | null {
  const p = pending;
  pending = null;
  return p && now - p.at < 3000 ? p.dir : null;
}
