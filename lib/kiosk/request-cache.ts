/**
 * In-memory cache for kiosk GET requests: answers repeats from memory for
 * `ttlMs`, shares one request between callers asking at once, keeps at most
 * `max` entries (least recently used goes first), and keeps only results
 * `keep` accepts (failures are asked again on the next tap).
 */
export type RequestCache<T> = {
  get: (key: string, load: () => Promise<T>) => Promise<T>;
  peek: (key: string) => T | undefined;
};

export function createRequestCache<T>({
  ttlMs,
  max,
  keep,
  now = Date.now,
}: {
  ttlMs: number;
  max: number;
  keep: (value: T) => boolean;
  now?: () => number;
}): RequestCache<T> {
  const done = new Map<string, { value: T; at: number }>();
  const pending = new Map<string, Promise<T>>();

  const peek = (key: string) => {
    const hit = done.get(key);
    if (!hit) return undefined;
    if (now() - hit.at > ttlMs) {
      done.delete(key);
      return undefined;
    }
    done.delete(key); // re-insert: Map order is the recency order
    done.set(key, hit);
    return hit.value;
  };

  const get = (key: string, load: () => Promise<T>) => {
    const hit = peek(key);
    if (hit !== undefined) return Promise.resolve(hit);
    const inFlight = pending.get(key);
    if (inFlight) return inFlight;
    const p = load()
      .then((value) => {
        if (keep(value)) {
          done.set(key, { value, at: now() });
          while (done.size > max) done.delete(done.keys().next().value!);
        }
        return value;
      })
      .finally(() => pending.delete(key));
    pending.set(key, p);
    return p;
  };

  return { get, peek };
}
