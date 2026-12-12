'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { RequestStatusBadge } from '@/components/ui/RequestStatusBadge';
import type { StaffRequestFilter } from '@/lib/db/requests';
import type { WorkStatus } from '@/lib/db/status';
import type { RequestCategory } from '@/lib/rules/requests';

export type StaffRequestView = {
  id: string;
  roomNumber: string;
  firstName: string;
  category: RequestCategory;
  quantity: number | null;
  notes: string | null;
  status: WorkStatus;
  requestedLabel: string;
};

const FILTERS: readonly StaffRequestFilter[] = ['open', 'completed', 'cancelled', 'all'];
const COLUMNS = ['room', 'guest', 'item', 'quantity', 'notes', 'status', 'requested', 'actions'] as const;

type Move = { id: string; from: WorkStatus; to: WorkStatus };

/** The staff request queue with its filter and row actions (M2 spec §6.5). */
export function RequestsTable({ rows, filter }: { rows: StaffRequestView[]; filter: StaffRequestFilter }) {
  const t = useTranslations();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Move | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  async function move({ id, from, to }: Move) {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/staff/requests/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from, to }),
      });
      if (res.status === 409) setToast(t('errors.conflict'));
      else if (!res.ok) setToast(t('staff.requests.failed'));
    } catch {
      setToast(t('staff.requests.failed'));
    }
    setBusyId(null);
    setConfirm(null);
    router.refresh();
  }

  const chip = (active: boolean) =>
    'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors ' +
    (active ? 'border-ink bg-ink text-paper' : 'border-hairline bg-paper text-ink hover:border-ink');

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={t('staff.requests.filters.label')}>
        <ul className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <li key={f}>
              <Link
                href={f === 'open' ? '/staff/requests' : `/staff/requests?filter=${f}`}
                aria-current={filter === f ? 'page' : undefined}
                className={chip(filter === f)}
              >
                {t(`staff.requests.filters.${f}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="overflow-x-auto border border-hairline">
        <table className="w-full border-collapse text-start text-sm">
          <thead className="bg-surface">
            <tr>
              {COLUMNS.map((c) => (
                <th key={c} scope="col" className="border-b border-hairline px-3 py-3 text-start font-semibold whitespace-nowrap">
                  {t(`staff.requests.columns.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const busy = busyId === r.id;
              return (
                <tr key={r.id} className="border-b border-hairline align-top last:border-b-0">
                  <td className="px-3 py-3 font-semibold tabular-nums">{r.roomNumber}</td>
                  <td className="px-3 py-3">{r.firstName}</td>
                  <td className="px-3 py-3">{t(`kiosk.services.items.${r.category}.label`)}</td>
                  <td className="px-3 py-3 tabular-nums">{r.quantity ?? ''}</td>
                  <td className="max-w-xs px-3 py-3 whitespace-pre-wrap break-words">{r.notes}</td>
                  <td className="px-3 py-3">
                    <RequestStatusBadge status={r.status} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-ink-muted">{r.requestedLabel}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      {r.status === 'pending' ? (
                        <Button disabled={busy} onClick={() => void move({ id: r.id, from: 'pending', to: 'in_progress' })}>
                          {t('staff.requests.actions.start')}
                        </Button>
                      ) : null}
                      {r.status === 'in_progress' ? (
                        <Button disabled={busy} onClick={() => void move({ id: r.id, from: 'in_progress', to: 'completed' })}>
                          {t('staff.requests.actions.complete')}
                        </Button>
                      ) : null}
                      {r.status === 'pending' || r.status === 'in_progress' ? (
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => setConfirm({ id: r.id, from: r.status, to: 'cancelled' })}
                        >
                          {t('staff.requests.actions.cancel')}
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="p-6 text-ink-muted">{t('staff.requests.empty')}</p> : null}
      </div>

      <Modal open={confirm !== null} onClose={() => !busyId && setConfirm(null)} title={t('staff.requests.cancelTitle')}>
        <p>{t('staff.requests.cancelBody')}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={busyId !== null} onClick={() => setConfirm(null)}>
            {t('staff.requests.keep')}
          </Button>
          <Button
            disabled={busyId !== null}
            onClick={() => confirm && void move(confirm)}
            className="bg-status-cancelled hover:bg-status-cancelled/90"
          >
            {t('staff.requests.cancelConfirm')}
          </Button>
        </div>
      </Modal>
      <div
        role="status"
        aria-live="polite"
        className={toast ? 'fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md border border-status-cancelled bg-paper px-4 py-3 text-status-cancelled shadow-sm' : 'sr-only'}
      >
        {toast}
      </div>
    </div>
  );
}
