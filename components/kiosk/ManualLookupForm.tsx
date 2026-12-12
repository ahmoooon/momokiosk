'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldClass } from '@/components/ui/Field';

const input = fieldClass('kiosk');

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
      className="flex flex-col gap-4 rounded-tile border-3 border-ink bg-white p-[clamp(1.25rem,3vw,2rem)]"
    >
      <h2 className="text-kiosk-body">
        {t('manualTitle')}
      </h2>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-e`} className="text-kiosk-small font-bold">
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
        <label htmlFor={`${id}-b`} className="text-kiosk-small font-bold">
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
