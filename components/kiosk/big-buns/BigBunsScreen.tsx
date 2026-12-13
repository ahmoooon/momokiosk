'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FakePayment } from '@/components/FakePayment';
import { useKioskBack, useKioskGuest, useReturnToWelcome } from '@/components/kiosk/KioskShell';
import { useErrorText } from '@/components/kiosk/useErrorText';
import { VerifyStep } from '@/components/kiosk/VerifyStep';
import { Button } from '@/components/ui/Button';
import type { BigBunsSettings, MenuItem } from '@/lib/db/menu';
import { MONEY_FORMAT } from '@/lib/i18n/format';
import { kioskFetch } from '@/lib/kiosk/api';
import { MAX_ITEMS, basketTotal, isOpenAt, nextOpening } from '@/lib/rules/big-buns';
import { BasketPill } from './BasketPill';
import { ChooseStep, type Fulfilment } from './ChooseStep';
import { DoneStep, type PlacedOrder } from './DoneStep';
import { flyToBasket, popBasket } from './fly-to-basket';
import { MenuList } from './MenuList';
import { ReviewStep } from './ReviewStep';
import { useBasket } from './useBasket';
import styles from './big-buns.module.css';

type Payment = 'pay_now' | 'room_charge';
type Step =
  | { step: 'menu' }
  | { step: 'review' }
  | { step: 'verify' }
  | { step: 'choose'; fulfilment: Fulfilment | null }
  | { step: 'pay'; fulfilment: Fulfilment; guest: boolean }
  | { step: 'done'; order: PlacedOrder; payment: Payment };

/** Open or closed, re-checked every 30 s (KL time). */
function useOpenNow(settings: BigBunsSettings, initial: boolean): boolean {
  const [open, setOpen] = useState(initial);
  useEffect(() => {
    const check = () => setOpen(isOpenAt(settings, new Date()));
    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [settings]);
  return open;
}

/**
 * Big Buns (M5 spec §5.3): the menu, open to everyone, then Review → Pay and
 * pick up, or (verified guest) room or pickup → pay now or charge to the room.
 * The basket lives in this screen's state, so Home or the idle reset clears it.
 */
export function BigBunsScreen({ menu, settings, openAtRender }: { menu: MenuItem[]; settings: BigBunsSettings; openAtRender: boolean }) {
  const t = useTranslations('kiosk.bigBuns');
  const tErr = useTranslations('errors');
  const format = useFormatter();
  const errorText = useErrorText();
  const { guest, refresh, end } = useKioskGuest();
  const returnToWelcome = useReturnToWelcome();
  const basket = useBasket();
  const open = useOpenNow(settings, openAtRender);
  const [state, setState] = useState<Step>({ step: 'menu' });
  const [error, setError] = useState<string | null>(null);
  const [soldOut, setSoldOut] = useState<string[]>([]);
  const [placing, setPlacing] = useState(false);
  // One idempotency key per Review visit: a double tap or a retry is the same order.
  const key = useRef<string>('');
  const inFlight = useRef(false);

  const pill = useRef<HTMLButtonElement>(null);
  // The pill's number catches up when the dot lands; steppers update it at once.
  const [shown, setShown] = useState(0);
  const [live, setLive] = useState('');
  const flying = useRef(0);
  useEffect(() => {
    if (flying.current === 0) setShown(basket.count);
  }, [basket.count]);

  const items = useMemo(() => new Map(menu.map((i) => [i.id, i])), [menu]);
  const prices = useMemo(() => new Map(menu.map((i) => [i.id, i.priceMyr])), [menu]);
  const total = basketTotal(basket.lines, prices);
  const closedText = open ? null : t('closedBar', { time: nextOpening(settings) });

  const go = useCallback((next: Step) => {
    setState(next);
    window.scrollTo({ top: 0 });
  }, []);
  const toReview = useCallback(() => {
    key.current = crypto.randomUUID();
    setError(null);
    go({ step: 'review' });
  }, [go]);

  const onAdd = useCallback(
    (item: MenuItem, button: HTMLElement) => {
      if (!basket.add(item.id)) return;
      const count = basket.count + 1;
      setLive(t('basketLive', { name: item.name, count }));
      flying.current += 1;
      // Measure now: the Add button is replaced by the stepper on this render.
      const start = button.getBoundingClientRect();
      // Next frame: the pill has appeared, so the dot flies to where it really is.
      requestAnimationFrame(() => {
        const target = pill.current;
        void (target ? flyToBasket(start, target) : Promise.resolve()).then(() => {
          flying.current -= 1;
          setShown((n) => Math.max(n, count));
          if (pill.current) popBasket(pill.current);
        });
      });
    },
    [basket, t],
  );

  /** Places the order; after a demo payment, any failure says the payment was not taken. */
  const place = useCallback(
    async (payment: Payment, fulfilment: Fulfilment, paid: boolean, from: Step) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setPlacing(true);
      setError(null);
      const res = await kioskFetch<PlacedOrder>('/api/kiosk/orders', {
        method: 'POST',
        headers: { 'idempotency-key': key.current },
        body: JSON.stringify({ lines: basket.lines, payment, fulfilment }),
      });
      inFlight.current = false;
      setPlacing(false);
      if (res.ok) {
        basket.clear();
        setSoldOut([]);
        return go({ step: 'done', order: res.data, payment });
      }
      const notTaken = paid ? ` ${t('notTaken')}` : '';
      if (res.error === 'unavailable') {
        const ids = res.unavailableIds ?? [];
        setSoldOut((s) => [...new Set([...s, ...ids.map((id) => items.get(id)?.name ?? '').filter(Boolean)])]);
        for (const id of ids) basket.remove(id);
        key.current = crypto.randomUUID();
        go({ step: 'review' });
        return setError(tErr('unavailable') + notTaken);
      }
      if (res.error === 'not_verified' || res.error === 'session_expired') {
        end();
        go({ step: 'verify' });
        return setError(tErr('not_verified') + notTaken);
      }
      if (res.error === 'not_checked_in') {
        go(from.step === 'pay' ? { step: 'choose', fulfilment } : from);
        return setError(t('notCheckedIn') + notTaken);
      }
      const message = errorText(res) + notTaken;
      if (from.step === 'pay') {
        go(from.guest ? { step: 'choose', fulfilment } : { step: 'review' });
      } else {
        go(from);
      }
      setError(message);
    },
    [basket, end, errorText, go, items, t, tErr],
  );

  const back = useCallback(() => {
    setError(null);
    setState((s) => {
      if (s.step === 'review') return { step: 'menu' };
      if (s.step === 'verify' || s.step === 'choose') return { step: 'review' };
      if (s.step === 'pay') return s.guest ? { step: 'choose', fulfilment: s.fulfilment } : { step: 'review' };
      return s;
    });
  }, []);
  const hasBack = !placing && state.step !== 'menu' && state.step !== 'done';
  useKioskBack(hasBack ? back : null);

  // The guest signed out (chip) while choosing: ask again.
  if (state.step === 'choose' && !guest && !placing) setState({ step: 'verify' });

  const heading = (
    <header className="flex flex-col gap-3">
      <h1 className="text-sign">{t('title')}</h1>
      <p data-testid="big-buns-status" className="flex items-center gap-2 text-kiosk-body font-semibold">
        <span aria-hidden="true" className={`inline-block size-3 rounded-full border-2 border-ink ${open ? 'bg-sage' : 'bg-peach'}`} />
        <span>{open ? t('openNow', { opens: settings.opensAt, closes: settings.closesAt }) : t('closedStatus', { time: nextOpening(settings) })}</span>
      </p>
      {state.step === 'menu' && settings.promo ? (
        <p data-testid="promo" className="rounded-tile border-3 border-ink bg-butter p-4 text-kiosk-body font-semibold">
          {settings.promo} {t('promoSuffix')}
        </p>
      ) : null}
    </header>
  );

  return (
    <div className="flex flex-col gap-6 pb-36">
      <BasketPill count={basket.count} shown={shown} pillRef={pill} onOpen={toReview} />
      <p data-testid="basket-live" aria-live="polite" className="sr-only">
        {live}
      </p>
      {heading}

      {state.step === 'menu' ? <MenuList menu={menu} basket={basket} onAdd={onAdd} /> : null}

      {state.step === 'review' ? (
        <ReviewStep
          items={items}
          basket={basket}
          total={total}
          soldOut={soldOut}
          error={error}
          closedText={closedText}
          onBackToMenu={() => go({ step: 'menu' })}
          onPayPickup={() => {
            setError(null);
            go({ step: 'pay', fulfilment: 'pickup', guest: false });
          }}
          onStaying={() => {
            setError(null);
            go(guest ? { step: 'choose', fulfilment: null } : { step: 'verify' });
          }}
        />
      ) : null}

      {state.step === 'verify' ? (
        <section className="flex flex-col gap-6">
          <h2 className="text-kiosk-title font-semibold">{t('verifyTitle')}</h2>
          {error ? (
            <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 text-kiosk-body font-bold">
              {error}
            </p>
          ) : null}
          <VerifyStep
            purpose="instay"
            onVerified={() => {
              setError(null);
              void refresh().then(() => go({ step: 'choose', fulfilment: null }));
            }}
          />
        </section>
      ) : null}

      {state.step === 'choose' && guest ? (
        <ChooseStep
          room={guest.roomNumber}
          fulfilment={state.fulfilment}
          placing={placing}
          error={error}
          onFulfilment={(f) => {
            setError(null);
            setState({ step: 'choose', fulfilment: f });
          }}
          onPayNow={() => state.fulfilment && go({ step: 'pay', fulfilment: state.fulfilment, guest: true })}
          onCharge={() => state.fulfilment && void place('room_charge', state.fulfilment, false, state)}
        />
      ) : null}

      {state.step === 'pay' ? (
        <section className="flex flex-col gap-6">
          <p className="flex items-baseline justify-between gap-4 text-kiosk-title font-semibold">
            <span>{t('total')}</span>
            <span dir="ltr" className="tabular-nums">{t('price', { amount: format.number(total, MONEY_FORMAT) })}</span>
          </p>
          {placing ? (
            <p role="status" className="text-kiosk-body font-semibold">
              {t('placing')}
            </p>
          ) : null}
          <FakePayment size="kiosk" amountMyr={total} onSuccess={() => place('pay_now', state.fulfilment, true, state)} />
        </section>
      ) : null}

      {state.step === 'done' ? (
        <DoneStep
          order={state.order}
          payment={state.payment}
          onNewOrder={() => {
            setSoldOut([]);
            go({ step: 'menu' });
          }}
          onDone={returnToWelcome}
        />
      ) : null}

      {state.step === 'menu' || state.step === 'review' ? (
        <footer className="flex flex-col gap-2 text-kiosk-small text-ink-muted">
          {state.step === 'menu' ? <p>{t('priceNote')}</p> : null}
          <p>{t('source')}</p>
        </footer>
      ) : null}

      <div data-testid="basket-bar" data-on={state.step === 'menu' && basket.count > 0} aria-hidden={state.step !== 'menu' || basket.count === 0} className={styles.bar}>
        <div className="mx-auto flex max-w-[68rem] items-center justify-between gap-4">
          <p className="flex flex-col text-kiosk-body font-bold tabular-nums">
            {t('bar', { count: basket.count, total: format.number(total, MONEY_FORMAT) })}
            {basket.count >= MAX_ITEMS ? <span className="text-kiosk-small font-semibold text-ink-muted">{t('limit')}</span> : null}
          </p>
          <Button size="kiosk" disabled={!open} onClick={toReview} className="max-w-[60%]">
            {open ? t('review') : closedText}
          </Button>
        </div>
      </div>
    </div>
  );
}
