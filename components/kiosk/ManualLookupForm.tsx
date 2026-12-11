'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';

const input = 'min-h-14 rounded-control border border-ink bg-paper px-4 text-kiosk-body';

/** Email + booking ID. Typing a room number is never a way in. */
export function ManualLookupForm({ busy, onSubmit }: { busy: boolean; onSubmit: (email: string, bookingId: string) => void }) {
  const t = useTranslations('kiosk.verify');
  const id = useId();
  const [email, setEmail] = useState('');
  const [bookingId, setBookingId] = useState('');

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (email.trim() && bookingId.trim()) onSubmit(email, bookingId);
      }}
      className="flex flex-col gap-4"
      aria-labelledby={`${id}-h`}
    >
      <h2 id={`${id}-h`} className="text-kiosk-body font-semibold">
        {t('manualTitle')}
      </h2>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-e`} className="text-kiosk-small font-medium">
          {t('email')}
        </label>
        <input
          id={`${id}-e`}
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-b`} className="text-kiosk-small font-medium">
          {t('bookingId')}
        </label>
        <input
          id={`${id}-b`}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="MOMO-XXXX-XXXX"
          aria-describedby={`${id}-bh`}
          value={bookingId}
          onChange={(e) => setBookingId(e.target.value)}
          className={`${input} font-mono uppercase`}
        />
        <p id={`${id}-bh`} className="text-kiosk-small text-ink-muted">
          {t('bookingIdHint')}
        </p>
      </div>
      <Button type="submit" size="kiosk" disabled={busy || !email.trim() || !bookingId.trim()}>
        {busy ? t('searching') : t('submit')}
      </Button>
    </form>
  );
}
