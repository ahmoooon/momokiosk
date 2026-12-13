'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { BigBunsSettings, MenuItem } from '@/lib/db/menu';
import { MONEY_FORMAT } from '@/lib/i18n/format';
import { MAX_ITEMS, basketTotal, isOpenAt, nextOpening } from '@/lib/rules/big-buns';
import { BasketPill } from './BasketPill';
import { flyToBasket, popBasket } from './fly-to-basket';
import { MenuList } from './MenuList';
import { useBasket } from './useBasket';
import styles from './big-buns.module.css';

type Step = 'menu' | 'review';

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
 * Big Buns (M5 spec §5.3): the menu, open to everyone. The basket lives in this
 * screen's state, so going Home or the idle reset clears it.
 */
export function BigBunsScreen({ menu, settings, openAtRender }: { menu: MenuItem[]; settings: BigBunsSettings; openAtRender: boolean }) {
  const t = useTranslations('kiosk.bigBuns');
  const format = useFormatter();
  const basket = useBasket();
  const open = useOpenNow(settings, openAtRender);
  const [step, setStep] = useState<Step>('menu');
  const pill = useRef<HTMLButtonElement>(null);
  // The pill's number catches up when the dot lands; steppers update it at once.
  const [shown, setShown] = useState(0);
  const [live, setLive] = useState('');
  const flying = useRef(0);
  useEffect(() => {
    if (flying.current === 0) setShown(basket.count);
  }, [basket.count]);

  const prices = new Map(menu.map((i) => [i.id, i.priceMyr]));
  const total = basketTotal(basket.lines, prices);

  const onAdd = useCallback(
    (item: MenuItem, button: HTMLElement) => {
      if (!basket.add(item.id)) return;
      const count = basket.count + 1;
      setLive(t('basketLive', { name: item.name, count }));
      if (!pill.current) return;
      flying.current += 1;
      void flyToBasket(button, pill.current).then(() => {
        flying.current -= 1;
        setShown((n) => Math.max(n, count));
        if (pill.current) popBasket(pill.current);
      });
    },
    [basket, t],
  );

  return (
    <div className="flex flex-col gap-6 pb-36">
      <BasketPill count={shown} pillRef={pill} onOpen={() => setStep('review')} />
      <p data-testid="basket-live" aria-live="polite" className="sr-only">
        {live}
      </p>

      <header className="flex flex-col gap-3">
        <h1 className="text-sign">{t('title')}</h1>
        <p data-testid="big-buns-status" className="flex items-center gap-2 text-kiosk-body font-semibold">
          <span aria-hidden="true" className={`inline-block size-3 rounded-full border-2 border-ink ${open ? 'bg-sage' : 'bg-peach'}`} />
          <span>{open ? t('openNow', { opens: settings.opensAt, closes: settings.closesAt }) : t('closedStatus', { time: nextOpening(settings) })}</span>
        </p>
        {settings.promo ? (
          <p data-testid="promo" className="rounded-tile border-3 border-ink bg-butter p-4 text-kiosk-body font-semibold">
            {settings.promo} {t('promoSuffix')}
          </p>
        ) : null}
      </header>

      {step === 'menu' ? <MenuList menu={menu} basket={basket} onAdd={onAdd} /> : null}

      <footer className="flex flex-col gap-2 text-kiosk-small text-ink-muted">
        <p>{t('priceNote')}</p>
        <p>{t('source')}</p>
      </footer>

      <div data-testid="basket-bar" data-on={step === 'menu' && basket.count > 0} aria-hidden={basket.count === 0} className={styles.bar}>
        <div className="mx-auto flex max-w-[68rem] items-center justify-between gap-4">
          <p className="flex flex-col text-kiosk-body font-bold tabular-nums">
            {t('bar', { count: basket.count, total: format.number(total, MONEY_FORMAT) })}
            {basket.count >= MAX_ITEMS ? <span className="text-kiosk-small font-semibold text-ink-muted">{t('limit')}</span> : null}
          </p>
          <Button size="kiosk" disabled={!open} onClick={() => setStep('review')} className="max-w-[60%]">
            {open ? t('review') : t('closedBar', { time: nextOpening(settings) })}
          </Button>
        </div>
      </div>
    </div>
  );
}
