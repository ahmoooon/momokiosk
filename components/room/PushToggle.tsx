'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';

type Env = 'server' | 'ios-install' | 'unsupported' | 'denied' | 'ready';

function detect(): Env {
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.userAgent.includes('Macintosh') && nav.maxTouchPoints > 1);
  const standalone = nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  // iOS only offers web push to Home Screen apps.
  if (ios && !standalone) return 'ios-install';
  if (!('serviceWorker' in nav) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return Notification.permission === 'denied' ? 'denied' : 'ready';
}
const noSubscribe = () => () => {};

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** "Turn on notifications" for this phone (web push), or the Add to Home Screen steps on iOS. */
export function PushToggle({ roomToken, vapidKey }: { roomToken: string; vapidKey: string }) {
  const t = useTranslations('room.notify');
  const env = useSyncExternalStore(noSubscribe, detect, () => 'server' as const);
  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'error' | 'denied'>('idle');

  useEffect(() => {
    if (env !== 'ready') return;
    navigator.serviceWorker
      .getRegistration('/room/')
      .then((reg) => reg?.pushManager.getSubscription())
      .then((s) => setSub(s ?? null))
      .catch(() => undefined);
  }, [env]);

  const turnOn = async () => {
    setState('busy');
    try {
      const reg = await navigator.serviceWorker.register('/room-sw.js', { scope: '/room/' });
      if ((await Notification.requestPermission()) !== 'granted') return setState('denied');
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) });
      const res = await fetch('/api/room/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomToken, subscription: s.toJSON() }) });
      if (!res.ok) throw new Error(String(res.status));
      setSub(s);
      setState('idle');
    } catch {
      setState('error');
    }
  };

  const turnOff = async () => {
    if (!sub) return;
    setState('busy');
    await fetch('/api/room/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomToken, endpoint: sub.endpoint }) }).catch(() => undefined);
    await sub.unsubscribe().catch(() => undefined);
    setSub(null);
    setState('idle');
  };

  if (env === 'server') return null;
  if (env === 'ios-install') {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-bold">{t('iosTitle')}</p>
        <ol className="list-decimal ps-6">
          <li>{t('ios1')}</li>
          <li>{t('ios2')}</li>
          <li>{t('ios3')}</li>
        </ol>
      </div>
    );
  }
  if (env === 'unsupported') return <p className="text-ink-muted">{t('pushUnsupported')}</p>;
  if (env === 'denied' || state === 'denied') return <p className="text-ink-muted">{t('pushDenied')}</p>;
  if (sub) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-bold">{t('pushIsOn')}</p>
        <Button variant="secondary" onClick={() => void turnOff()} disabled={state === 'busy'}>
          {t('pushOff')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={() => void turnOn()} disabled={state === 'busy' || !vapidKey} aria-busy={state === 'busy'}>
        {t('pushButton')}
      </Button>
      {state === 'error' ? <p role="alert" className="font-bold">{t('linkFailed')}</p> : null}
    </div>
  );
}
