import { getFormatter, getTranslations } from 'next-intl/server';
import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { LanguageMenu } from '@/components/kiosk/LanguageMenu';
import { AskBubble } from '@/components/kiosk/start/AskBubble';
import { KlClock } from '@/components/kiosk/start/KlClock';
import { SheetButton } from '@/components/kiosk/start/SheetButton';
import { Ticker } from '@/components/kiosk/start/Ticker';
import styles from '@/components/kiosk/start/start.module.css';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { listUpcomingEvents } from '@/lib/db/events';
import { EVENT_TIME_FORMAT } from '@/lib/i18n/format';
import { eventChip } from '@/lib/kiosk/event-chip';
import { greetingFor } from '@/lib/kiosk/greeting';
import { PHOTOS, PHOTO_LIST, type Photo } from '@/lib/photos';
import { EVENTS_TOPIC } from '@/lib/realtime/channels';
import { KL_TZ } from '@/lib/time';
import { NavLink } from '@/components/kiosk/NavLink';

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

function Photo({ photo, sizes, preload = false }: { photo: Photo; sizes: string; preload?: boolean }) {
  return <Image src={photo.src960} alt="" fill sizes={sizes} preload={preload} />;
}

function SheetHeader({ photo, fill }: { photo?: Photo; fill?: string }) {
  return photo ? <Image src={photo.src960} alt={photo.alt} fill sizes="100vw" /> : <div className={`absolute inset-0 ${fill ?? 'bg-butter'}`} />;
}

const QR_ART = (
  <svg viewBox="0 0 70 70" aria-hidden="true">
    <g fill="#26302a">
      <rect x="0" y="0" width="22" height="22" rx="4" />
      <rect x="48" y="0" width="22" height="22" rx="4" />
      <rect x="0" y="48" width="22" height="22" rx="4" />
      <rect x="28" y="4" width="8" height="8" />
      <rect x="30" y="20" width="10" height="8" />
      <rect x="28" y="34" width="14" height="8" />
      <rect x="48" y="30" width="8" height="10" />
      <rect x="60" y="40" width="10" height="8" />
      <rect x="30" y="52" width="8" height="14" />
      <rect x="46" y="52" width="12" height="8" />
      <rect x="62" y="58" width="8" height="12" />
      <rect x="6" y="30" width="12" height="8" />
    </g>
    <g fill="#FFF8EC">
      <rect x="5" y="5" width="12" height="12" rx="2" />
      <rect x="53" y="5" width="12" height="12" rx="2" />
      <rect x="5" y="53" width="12" height="12" rx="2" />
    </g>
  </svg>
);

const KEY_ART = (
  <svg viewBox="0 0 80 40" aria-hidden="true">
    <circle cx="18" cy="20" r="14" fill="#FFF8EC" stroke="#26302a" strokeWidth="3.5" />
    <circle cx="18" cy="20" r="5" fill="#26302a" />
    <path d="M32 20h44M62 20v10M72 20v8" stroke="#26302a" strokeWidth="4.5" strokeLinecap="round" fill="none" />
  </svg>
);

const line = { fill: 'none', stroke: '#26302a', strokeWidth: 3.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const BELL = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M8 34h32M12 34a12 12 0 0 1 24 0M24 18v-4M20 14h8" />
    <path d="M6 40h36" />
  </svg>
);
const TAXI = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M8 30l3-10a4 4 0 0 1 4-3h18a4 4 0 0 1 4 3l3 10v8H8z" />
    <path d="M8 30h32" />
    <circle cx="15" cy="34" r="1.5" fill="#26302a" />
    <circle cx="33" cy="34" r="1.5" fill="#26302a" />
    <path d="M19 12h10" />
  </svg>
);
const KEY = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <circle cx="15" cy="24" r="8" />
    <path d="M23 24h18M35 24v6M40 24v4" />
  </svg>
);
const CHAT = (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0 m-auto size-40" {...line}>
    <path d="M8 12h32v20H20l-8 7v-7H8z" />
  </svg>
);

/** One cell of the service grid: the hover wrapper, the entrance delay and the column span. */
function Cell({ span, d, children }: { span: 'span6' | 'span3' | 'span2'; d: number; children: ReactNode }) {
  return (
    <div className={`${styles.cell} ${styles[span]} ${styles.hv} hv ${styles.e}`} style={delay(d)}>
      {children}
    </div>
  );
}

/**
 * Kiosk start screen (v4): greeting, check-in / check-out, what's on, and the
 * hotel's services. Every arrival here is a new guest, so the entrance plays
 * on each visit; live event changes re-render it in place.
 */
export default async function StartScreen() {
  const t = await getTranslations('kiosk');
  const s = await getTranslations('kiosk.start');
  const format = await getFormatter();
  const now = new Date();
  const events = await listUpcomingEvents(now);
  const chip = eventChip(events, now);
  const when = (iso: string) => format.dateTime(new Date(iso), EVENT_TIME_FORMAT);
  const chipText = chip
    ? chip.kind === 'now'
      ? s('chip.now')
      : chip.kind === 'later'
        ? s('chip.later', { date: format.dateTime(new Date(chip.startsAt), { weekday: 'short', day: 'numeric', month: 'short', timeZone: KL_TZ }) })
        : s(`chip.${chip.kind}`, { time: format.dateTime(new Date(chip.startsAt), { hour: 'numeric', minute: '2-digit', timeZone: KL_TZ }) })
    : null;
  const ticker = events.slice(0, 6).map((e) => s('ticker', { title: e.title, when: when(e.startsAt) }));
  const tile = `${styles.tile} press press-tile`;
  const soon = (key: 'bigBuns' | 'ai' | 'discover' | 'rides') => (
    <>
      <p className={styles.sub}>{s(`sheets.${key}.body`)}</p>
      <span className={styles.soon}>{s('comingSoon')}</span>
    </>
  );

  return (
    <KioskPage>
      <div className={`${styles.screen} grain`}>
        <div className="pointer-events-none absolute start-4 top-24 z-10">
          <LiveRefresh topic={EVENTS_TOPIC} />
        </div>
        <div className={styles.hero}>
          <div className={styles.slideClip} aria-hidden="true">
            <div className={styles.slides}>
              <div className={styles.slide}>
                <Photo photo={PHOTOS.skyline} sizes="100vw" preload />
              </div>
              <div className={styles.slide}>
                <Photo photo={PHOTOS.rooftop} sizes="100vw" />
              </div>
            </div>
          </div>
          <header className={styles.top}>
            <p className={`${styles.logo} ${styles.e}`} style={delay(60)} translate="no">
              MoMo<i>’</i>s
            </p>
            <div className={`${styles.meta} ${styles.e}`} style={delay(100)}>
              <KlClock />
              <span className="opacity-70">KL</span>
              <LanguageMenu tone="onPhoto" />
            </div>
          </header>
          <div className={styles.greet}>
            <p className={styles.e} style={delay(120)}>
              {s('welcome')}
            </p>
            <h1 className={styles.e} style={delay(180)}>
              {s(`greeting.${greetingFor(now)}`)}
            </h1>
          </div>
          <NavLink dir="forward" href="/kiosk/check-in" aria-label={t('home.checkIn')} className={styles.sticker}>
            <svg viewBox="0 0 150 150" aria-hidden="true">
              <defs>
                <path id="sticker-circle" d="M75 75 m-56 0 a56 56 0 1 1 112 0 a56 56 0 1 1 -112 0" />
              </defs>
              <circle cx="75" cy="75" r="73" fill="#fbce81" stroke="#26302a" strokeWidth="3" />
              <text fontFamily="var(--font-display)" fontWeight="800" fontSize="17" letterSpacing="2" fill="#26302a">
                <textPath href="#sticker-circle" textLength="345" lengthAdjust="spacingAndGlyphs">
                  {s('sticker')}
                </textPath>
              </text>
            </svg>
            <b aria-hidden="true">↓</b>
          </NavLink>
        </div>

        <main className="flex min-h-0 flex-1 flex-col">
          <div className={styles.acts}>
            <div className={`${styles.hv} hv flex ${styles.e}`} style={delay(240)}>
              <NavLink dir="forward" href="/kiosk/check-in" data-fit="check-in" className={`${styles.slab} ${styles.checkIn} press press-slab flex-1`}>
                <span className={styles.qr}>{QR_ART}</span>
                <h2>{t('home.checkIn')}</h2>
                <p>{t('home.checkInHint')}</p>
              </NavLink>
            </div>
            <div className={`${styles.hv} hv flex ${styles.e}`} style={delay(290)}>
              <NavLink dir="forward" href="/kiosk/check-out" data-fit="check-out" className={`${styles.slab} ${styles.checkOut} press press-slab flex-1`}>
                <span className={styles.key}>{KEY_ART}</span>
                <h2>{t('home.checkOut')}</h2>
                <p>{t('home.checkOutHint')}</p>
              </NavLink>
            </div>
          </div>

          {ticker.length > 0 ? <Ticker items={ticker} /> : null}

          <div className={`${styles.sh} ${styles.e}`} style={delay(400)}>
            <h2>{s('whileHere')}</h2>
            <span>{s('tapCard')}</span>
          </div>
          <div className={styles.grid} data-testid="tile-grid">
            <Cell span="span6" d={430}>
              <SheetButton
                className={tile}
                title={s('sheets.bigBuns.title')}
                header={<SheetHeader photo={PHOTOS.burger} />}
                content={
                  <>
                    <span className={styles.photo}>
                      <Photo photo={PHOTOS.burger} sizes="50vw" />
                    </span>
                    <span className={styles.tag}>{s('toYourRoom')}</span>
                    <span className={styles.lab} data-fit="big-buns">
                      {t('home.tiles.bigBuns')}
                    </span>
                  </>
                }
              >
                {soon('bigBuns')}
              </SheetButton>
            </Cell>
            <Cell span="span6" d={470}>
              <NavLink dir="forward" href="/kiosk/playground" className={tile}>
                <span className={styles.photo}>
                  <Photo photo={PHOTOS.rooftop} sizes="50vw" />
                </span>
                {chipText ? (
                  <span className={styles.live}>
                    <i aria-hidden="true" />
                    {chipText}
                  </span>
                ) : null}
                <span className={styles.lab} data-fit="playground">
                  {t('home.tiles.playground')}
                </span>
              </NavLink>
            </Cell>
            <Cell span="span3" d={510}>
              <SheetButton
                className={`${tile} ${styles.ai}`}
                title={s('sheets.ai.title')}
                header={
                  <>
                    <SheetHeader fill="bg-butter" />
                    {CHAT}
                  </>
                }
                content={
                  <>
                    <span className={styles.tileTitle} data-fit="ask">
                      {t('home.tiles.ai')}
                    </span>
                    <AskBubble samples={s.raw('askSamples') as string[]} />
                  </>
                }
              >
                {soon('ai')}
              </SheetButton>
            </Cell>
            <Cell span="span3" d={550}>
              <SheetButton
                className={tile}
                title={s('sheets.discover.title')}
                header={<SheetHeader photo={PHOTOS.nasiLemak} />}
                content={
                  <>
                    <span className={styles.photo}>
                      <Photo photo={PHOTOS.nasiLemak} sizes="25vw" />
                    </span>
                    <span className={styles.lab} data-fit="discover">
                      {t('home.tiles.discover')}
                    </span>
                  </>
                }
              >
                {soon('discover')}
              </SheetButton>
            </Cell>
            <Cell span="span2" d={590}>
              <NavLink dir="forward" href="/kiosk/services" className={`${tile} ${styles.icon} bg-sage!`} data-fit="help">
                {BELL}
                <span className={styles.tileTitle}>{t('home.tiles.services')}</span>
              </NavLink>
            </Cell>
            <Cell span="span2" d={630}>
              <SheetButton
                className={`${tile} ${styles.icon} bg-peach!`}
                title={s('sheets.rides.title')}
                header={<SheetHeader photo={PHOTOS.train} />}
                content={
                  <>
                    {TAXI}
                    <span className={styles.tileTitle} data-fit="rides">
                      {t('home.tiles.transport')}
                    </span>
                  </>
                }
              >
                {soon('rides')}
              </SheetButton>
            </Cell>
            <Cell span="span2" d={660}>
              <NavLink dir="forward" href="/kiosk/room" className={`${tile} ${styles.icon}`} data-fit="room">
                {KEY}
                <span className={styles.tileTitle}>{t('home.tiles.room')}</span>
              </NavLink>
            </Cell>
          </div>
        </main>

        <footer className={`${styles.foot} ${styles.e}`} style={delay(690)}>
          <span>{s('footerHelp')}</span>
          <div className={styles.footLinks}>
            <span>{s('footerLanguages')}</span>
            <SheetButton
              className={styles.creditsBtn}
              title={s('photoCredits')}
              header={<SheetHeader photo={PHOTOS.skyline} />}
              content={s('photoCredits')}
            >
              <p className={styles.sub}>{s('credits.intro')}</p>
              <ul className="flex flex-col gap-3">
                {PHOTO_LIST.map((p) => (
                  <li key={p.src500} className={styles.credit}>
                    <Image src={p.src500} alt={p.alt} width={120} height={84} />
                    <p>
                      <b>{p.title}</b>
                      <br />
                      {s('credits.by', { author: p.author })} · {s('credits.licence', { licence: p.licence })}
                      <br />
                      <span className="break-all text-ink-muted">{p.sourceUrl.replace('https://', '')}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </SheetButton>
          </div>
        </footer>
      </div>
    </KioskPage>
  );
}
