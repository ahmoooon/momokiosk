'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { stayQuery } from '@/lib/book-params';
import { validateStay } from '@/lib/db/stay-rules';
import { addDays, klToday } from '@/lib/time';

const input = 'min-h-11 rounded-input border-3 border-ink bg-white px-3 text-base';

export function SearchForm({ initial }: { initial?: { arrival: string; departure: string; guests: number } }) {
  const t = useTranslations();
  const router = useRouter();
  const id = useId();
  const today = klToday();
  const [arrival, setArrival] = useState(initial?.arrival ?? today);
  const [departure, setDeparture] = useState(initial?.departure ?? addDays(today, 1));
  const [guests, setGuests] = useState(String(initial?.guests ?? 2));
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const stay = { arrival, departure, guests: Number(guests) };
    const problem = !arrival || !departure ? 'departure_before_arrival' : validateStay(stay, klToday());
    if (problem) {
      setError(t(`errors.${problem}`));
      return;
    }
    setError(null);
    router.push(`/book/select?${stayQuery(stay)}`);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-card border-3 border-ink bg-cream p-5 shadow-slab sm:p-6" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-2xl">
        {t('book.search.heading')}
      </h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-a`} className="text-sm font-bold">
            {t('book.search.arrival')}
          </label>
          <input id={`${id}-a`} type="date" min={today} value={arrival} onChange={(e) => setArrival(e.target.value)} className={input} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-d`} className="text-sm font-bold">
            {t('book.search.departure')}
          </label>
          <input id={`${id}-d`} type="date" min={arrival || today} value={departure} onChange={(e) => setDeparture(e.target.value)} className={input} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-g`} className="text-sm font-bold">
            {t('book.search.guests')}
          </label>
          <select id={`${id}-g`} value={guests} onChange={(e) => setGuests(e.target.value)} className={input}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">{t('book.search.submit')}</Button>
      </div>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
