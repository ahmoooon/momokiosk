'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { MONEY_FORMAT } from '@/lib/i18n/format';
import { Button } from './ui/Button';

type Method = 'card' | 'ewallet' | 'duitnow';
const METHODS: Method[] = ['card', 'ewallet', 'duitnow'];
const PROCESSING_MS = 1500;

/**
 * Shared demo payment (/book, kiosk check-out, Big Buns later). Always succeeds
 * after a short "Processing…". No real card input exists: fields are dummy and
 * disabled. The Pay button locks on the first tap until onSuccess settles.
 */
export function FakePayment({
  amountMyr,
  onSuccess,
  disabled = false,
  size = 'default',
}: {
  amountMyr: number;
  onSuccess: () => Promise<void> | void;
  disabled?: boolean;
  size?: 'default' | 'kiosk';
}) {
  const t = useTranslations('payment');
  const format = useFormatter();
  const id = useId();
  const [method, setMethod] = useState<Method>('card');
  const [phase, setPhase] = useState<'idle' | 'processing' | 'done'>('idle');
  const busy = useRef(false);
  const amount = format.number(amountMyr, MONEY_FORMAT);
  const text = size === 'kiosk' ? 'text-kiosk-small' : 'text-sm';
  const chipHeight = size === 'kiosk' ? 'min-h-14' : 'min-h-11';

  async function pay() {
    if (busy.current || disabled) return;
    busy.current = true;
    setPhase('processing');
    await new Promise((r) => setTimeout(r, PROCESSING_MS));
    try {
      await onSuccess();
    } finally {
      setPhase('done');
    }
  }

  const field = (label: string, value: string, key: string) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${key}`} className={`${text} font-medium`}>
        {label}
      </label>
      <input
        id={`${id}-${key}`}
        value={value}
        disabled
        readOnly
        className="min-h-11 rounded-input border-3 border-ink/30 bg-cream px-3 font-mono text-ink-muted"
      />
    </div>
  );

  return (
    <section aria-labelledby={`${id}-h`} className="flex flex-col gap-5 rounded-tile border-3 border-ink bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`${id}-h`} className="font-semibold">
          {t('heading')}
        </h3>
        <span className="rounded-full border border-status-checked-in px-3 py-1 text-sm font-semibold text-status-checked-in">
          {t('demoBadge')}
        </span>
      </div>

      <fieldset className="grid grid-cols-3 gap-2" disabled={phase !== 'idle'}>
        <legend className="sr-only">{t('heading')}</legend>
        {METHODS.map((m) => (
          <label
            key={m}
            className={
              `flex ${chipHeight} cursor-pointer items-center justify-center rounded-control border px-2 text-center font-medium ${text} ` +
              (method === m ? 'border-ink bg-ink text-paper' : 'border-hairline bg-paper text-ink')
            }
          >
            <input type="radio" name={`${id}-method`} value={m} checked={method === m} onChange={() => setMethod(m)} className="sr-only" />
            {t(`methods.${m}`)}
          </label>
        ))}
      </fieldset>

      {method === 'card' ? (
        <div className="flex flex-col gap-3">
          {field(t('cardNumber'), '4242 4242 4242 4242', 'number')}
          <div className="grid grid-cols-2 gap-3">
            {field(t('expiry'), '12/30', 'expiry')}
            {field(t('cvc'), '123', 'cvc')}
          </div>
          <p className={`${text} text-ink-muted`}>{t('cardNote')}</p>
        </div>
      ) : method === 'ewallet' ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-wallet`} className={`${text} font-medium`}>
            {t('wallet')}
          </label>
          <select id={`${id}-wallet`} disabled className="min-h-11 rounded-control border border-hairline bg-surface px-3 text-ink-muted">
            <option>Touch &apos;n Go eWallet</option>
          </select>
          <p className={`${text} text-ink-muted`}>{t('walletNote')}</p>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <div aria-hidden="true" className="grid size-24 grid-cols-4 gap-1 border border-hairline p-2">
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i} className={(i * 7) % 3 === 0 ? 'bg-ink-muted' : 'bg-surface'} />
            ))}
          </div>
          <p className={`${text} text-ink-muted`}>{t('duitnowNote')}</p>
        </div>
      )}

      {phase === 'done' ? (
        <p role="status" className={`${text} font-semibold text-status-checked-in`}>
          {t('paid')}
        </p>
      ) : (
        <Button size={size} onClick={pay} disabled={disabled || phase === 'processing'} aria-busy={phase === 'processing'} className="w-full">
          {phase === 'processing' ? t('processing') : t('pay', { amount })}
        </Button>
      )}
    </section>
  );
}
