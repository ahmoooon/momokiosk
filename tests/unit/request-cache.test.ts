import { describe, expect, it } from 'vitest';
import { createRequestCache } from '../../lib/kiosk/request-cache.ts';

type R = { ok: true; data: number } | { ok: false; error: string };

function setup(max = 3) {
  let t = 0;
  let calls = 0;
  const cache = createRequestCache<R>({ ttlMs: 1000, max, now: () => t, keep: (r) => r.ok });
  const load = (v: R) => async () => {
    calls++;
    return v;
  };
  return { cache, load, tick: (ms: number) => (t += ms), calls: () => calls };
}

describe('createRequestCache', () => {
  it('answers a repeat from memory, without loading again', async () => {
    const { cache, load, calls } = setup();
    expect(await cache.get('a', load({ ok: true, data: 1 }))).toEqual({ ok: true, data: 1 });
    expect(await cache.get('a', load({ ok: true, data: 2 }))).toEqual({ ok: true, data: 1 });
    expect(cache.peek('a')).toEqual({ ok: true, data: 1 });
    expect(calls()).toBe(1);
  });
  it('shares one request between callers asking at the same time', async () => {
    const { cache, load, calls } = setup();
    const [x, y] = await Promise.all([cache.get('a', load({ ok: true, data: 1 })), cache.get('a', load({ ok: true, data: 2 }))]);
    expect([x, y]).toEqual([{ ok: true, data: 1 }, { ok: true, data: 1 }]);
    expect(calls()).toBe(1);
  });
  it('forgets after the time to live', async () => {
    const { cache, load, tick, calls } = setup();
    await cache.get('a', load({ ok: true, data: 1 }));
    tick(1001);
    expect(cache.peek('a')).toBeUndefined();
    expect(await cache.get('a', load({ ok: true, data: 2 }))).toEqual({ ok: true, data: 2 });
    expect(calls()).toBe(2);
  });
  it('never keeps a failure, so the next tap asks again', async () => {
    const { cache, load, calls } = setup();
    await cache.get('a', load({ ok: false, error: 'maps_unavailable' }));
    expect(cache.peek('a')).toBeUndefined();
    await cache.get('a', load({ ok: true, data: 1 }));
    expect(calls()).toBe(2);
  });
  it('drops the least recently used entry when full', async () => {
    const { cache, load } = setup(2);
    await cache.get('a', load({ ok: true, data: 1 }));
    await cache.get('b', load({ ok: true, data: 2 }));
    cache.peek('a'); // a is now more recent than b
    await cache.get('c', load({ ok: true, data: 3 }));
    expect(cache.peek('b')).toBeUndefined();
    expect(cache.peek('a')).toBeDefined();
    expect(cache.peek('c')).toBeDefined();
  });
});
