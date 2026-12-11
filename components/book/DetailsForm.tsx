'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { z } from 'zod';
import { FakePayment } from '@/components/FakePayment';
import { ErrorState } from '@/components/ui/ErrorState';
import { API_ERROR_CODES, type ApiErrorCode } from '@/lib/api-errors';
import { stayQuery, type StayParams } from '@/lib/book-params';

const nameSchema = z.string().trim().min(1).max(80);
const emailSchema = z.string().trim().max(254).pipe(z.email());
const input = 'min-h-11 rounded-control border border-ink bg-paper px-3 text-base';

export function DetailsForm({ stay, roomTypeId, totalMyr }: { stay: StayParams; roomTypeId: string; totalMyr: number }) {
  const t = useTranslations();
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<ApiErrorCode | null>(null);
  const [creating, setCreating] = useState(false);
  const valid = nameSchema.safeParse(name).success && emailSchema.safeParse(email).success;

  async function createBooking() {
    setCreating(true);
    setError(null);
    let res: Response;
    try {
      res = await fetch('/api/book/reservations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ roomTypeId, ...stay, guestName: name, guestEmail: email }),
      });
    } catch {
      setCreating(false);
      setError('network');
      return;
    }
    if (res.status === 201) {
      router.push('/book/confirmation');
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (body.error === 'no_availability') {
      router.push(`/book/select?${stayQuery(stay, { error: 'no_availability' })}`);
      return;
    }
    setCreating(false);
    setError((API_ERROR_CODES as readonly string[]).includes(body.error ?? '') ? (body.error as ApiErrorCode) : 'server_error');
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={`${id}-h`} className="flex flex-col gap-4">
        <h2 id={`${id}-h`} className="text-lg font-semibold">
          {t('book.details.title')}
        </h2>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-n`} className="text-sm font-medium">
            {t('book.details.name')}
          </label>
          <input id={`${id}-n`} autoComplete="off" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-describedby={`${id}-nh`} className={input} />
          <p id={`${id}-nh`} className="text-sm text-ink-muted">
            {t('book.details.nameHelp')}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-e`} className="text-sm font-medium">
            {t('book.details.email')}
          </label>
          <input id={`${id}-e`} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={`${id}-eh`} className={input} />
          <p id={`${id}-eh`} className="text-sm text-ink-muted">
            {t('book.details.emailHelp')}
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t('book.details.payHeading')}</h2>
        {!valid ? <p className="text-sm text-ink-muted">{t('book.details.fillDetailsFirst')}</p> : null}
        <FakePayment amountMyr={totalMyr} disabled={!valid} onSuccess={createBooking} />
        {creating ? (
          <p role="status" className="text-ink-muted">
            {t('book.details.creating')}
          </p>
        ) : null}
        {error ? <ErrorState size="default" message={t(`errors.${error}`, { minutes: 5, date: '' })} onRetry={createBooking} /> : null}
      </section>
    </div>
  );
}
