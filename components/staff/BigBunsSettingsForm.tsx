'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { fieldClass } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import type { BigBunsSettings } from '@/lib/db/menu';

type Reason = 'input' | 'time' | 'hours' | 'promo';

/** Opening hours (KL) and the promotion line at the top of the kiosk menu. The server validates. */
export function BigBunsSettingsForm({ initial }: { initial: BigBunsSettings }) {
  const t = useTranslations('staff.menu.settings');
  const router = useRouter();
  const uid = useId();
  const [values, setValues] = useState(initial);
  const [reason, setReason] = useState<Reason | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: keyof BigBunsSettings) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setMessage(null);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setReason(null);
    setMessage(null);
    try {
      const res = await fetch('/api/staff/big-buns', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) });
      if (res.ok) {
        setMessage(t('saved'));
        router.refresh();
      } else if (res.status === 400) {
        const body = (await res.json().catch(() => ({}))) as { reason?: Reason };
        const r = body.reason ?? 'input';
        setReason(r);
        document.getElementById(`${uid}-${r === 'promo' ? 'promo' : r === 'hours' ? 'closesAt' : 'opensAt'}`)?.focus();
      } else {
        setMessage(t('failed'));
      }
    } catch {
      setMessage(t('failed'));
    }
    setBusy(false);
  }

  const timeInvalid = reason === 'time' || reason === 'hours';
  const errorId = `${uid}-error`;
  const titleId = `${uid}-title`;
  return (
    <form aria-labelledby={titleId} onSubmit={submit} noValidate className="flex flex-col gap-5 rounded-card border-3 border-ink bg-butter/40 p-6">
      <h2 id={titleId} className="text-2xl">
        {t('title')}
      </h2>
      <div className="grid gap-5 sm:grid-cols-[repeat(2,minmax(0,12rem))_1fr]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-opensAt`} className="font-bold">
            {t('opensAt')}
          </label>
          <input
            id={`${uid}-opensAt`}
            type="time"
            className={`${fieldClass()} tabular-nums`}
            value={values.opensAt}
            onChange={set('opensAt')}
            aria-invalid={reason === 'time' || undefined}
            aria-describedby={reason === 'time' ? errorId : undefined}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-closesAt`} className="font-bold">
            {t('closesAt')}
          </label>
          <input
            id={`${uid}-closesAt`}
            type="time"
            className={`${fieldClass()} tabular-nums`}
            value={values.closesAt}
            onChange={set('closesAt')}
            aria-invalid={timeInvalid || undefined}
            aria-describedby={timeInvalid ? errorId : undefined}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-promo`} className="font-bold">
            {t('promo')}
          </label>
          <textarea
            id={`${uid}-promo`}
            className={`${fieldClass()} min-h-11 py-2`}
            rows={3}
            maxLength={200}
            value={values.promo}
            onChange={set('promo')}
            aria-invalid={reason === 'promo' || undefined}
            aria-describedby={[`${uid}-promo-hint`, reason === 'promo' ? errorId : null].filter(Boolean).join(' ')}
          />
          <p id={`${uid}-promo-hint`} className="text-sm text-ink-muted">
            {t('promoHint')}
          </p>
        </div>
      </div>
      {reason ? (
        <p id={errorId} className="self-start rounded-xl border-2 border-peach bg-peach/15 px-3 py-1.5 text-sm font-bold">
          {t(`errors.${reason}`)}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
          {t('save')}
        </Button>
        <p role="status" className="font-bold empty:hidden">
          {message}
        </p>
      </div>
    </form>
  );
}
