'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import type { ReservationStatus } from '@/lib/db/status';

export type StaffRow = {
  id: string;
  bookingId: string;
  guestName: string;
  roomNumber: string;
  arrival: string;
  departure: string;
  guests: number;
  status: ReservationStatus;
  updatedLabel: string;
};

const STATUSES: ReservationStatus[] = ['confirmed', 'checked_in', 'checked_out', 'cancelled'];

export function ReservationsTable({ rows }: { rows: StaffRow[] }) {
  const t = useTranslations();
  const [filter, setFilter] = useState<ReservationStatus | 'all'>('all');
  const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
  const chip = (active: boolean) =>
    'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ' +
    (active ? 'border-ink bg-ink text-paper' : 'border-hairline bg-paper text-ink hover:border-ink');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t('staff.filters.label')} className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={filter === 'all'} className={chip(filter === 'all')} onClick={() => setFilter('all')}>
            {t('staff.filters.all')}
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" aria-pressed={filter === s} className={chip(filter === s)} onClick={() => setFilter(s)}>
              {t(`common.status.${s}`)}
            </button>
          ))}
        </div>
        <p className="text-sm text-ink-muted">{t('staff.count', { shown: shown.length, total: rows.length })}</p>
      </div>
      <div className="overflow-x-auto border border-hairline">
        <table className="w-full border-collapse text-start text-sm">
          <thead className="bg-surface">
            <tr>
              {(['bookingId', 'guest', 'room', 'stay', 'guests', 'status', 'updated'] as const).map((c) => (
                <th key={c} scope="col" className="border-b border-hairline px-3 py-3 text-start font-semibold whitespace-nowrap">
                  {t(`staff.columns.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-b border-hairline last:border-b-0">
                <td data-testid="booking-id" className="px-3 py-3 font-mono whitespace-nowrap">
                  {r.bookingId}
                </td>
                <td className="px-3 py-3">{r.guestName}</td>
                <td className="px-3 py-3 tabular-nums">{r.roomNumber}</td>
                <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                  {t('staff.stay', { arrival: r.arrival, departure: r.departure })}
                </td>
                <td className="px-3 py-3 tabular-nums">{r.guests}</td>
                <td className="px-3 py-3">
                  <Badge tone={r.status}>{t(`common.status.${r.status}`)}</Badge>
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-ink-muted">{r.updatedLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 ? <p className="p-6 text-ink-muted">{t('staff.empty')}</p> : null}
      </div>
    </div>
  );
}
