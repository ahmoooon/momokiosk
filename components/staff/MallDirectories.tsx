'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { KL_TZ } from '@/lib/time';

export type MallDirectoryRow = {
  placeId: string;
  name: string;
  url: string;
  importedAt: string | null;
  storeCount: number;
  lastError: string | null;
  lastErrorAt: string | null;
};

const REASONS = ['fetch_failed', 'too_few'] as const;
type Reason = (typeof REASONS)[number];
const asReason = (r: unknown): Reason => (REASONS.includes(r as Reason) ? (r as Reason) : 'fetch_failed');

/** One row per official mall directory: when it was saved, how many stores, the last failure, and Re-import. */
export function MallDirectories({ rows }: { rows: MallDirectoryRow[] }) {
  const t = useTranslations('staff.malls');
  const format = useFormatter();
  const router = useRouter();
  const [confirm, setConfirm] = useState<MallDirectoryRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const date = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short', year: 'numeric', timeZone: KL_TZ });

  const reimport = async (row: MallDirectoryRow) => {
    setBusy(row.placeId);
    setConfirm(null);
    setToast('');
    try {
      const res = await fetch('/api/staff/malls/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ placeId: row.placeId }),
      });
      const body = (await res.json().catch(() => ({}))) as { count?: number; error?: string; reason?: unknown; retryAfterSec?: number };
      if (res.ok && typeof body.count === 'number') setToast(t('imported', { count: body.count }));
      else if (res.status === 409) {
        const reason = t(`reasons.${asReason(body.reason)}`);
        setToast(row.importedAt ? t('failed', { reason, date: date(row.importedAt) }) : t('failedNoList', { reason }));
      } else if (res.status === 429) setToast(t('rateLimited', { seconds: body.retryAfterSec ?? 120 }));
      else setToast(t('error'));
    } catch {
      setToast(t('error'));
    } finally {
      setBusy(null);
      router.refresh();
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <ul aria-label={t('listLabel')} className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.placeId} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-3 border-ink bg-white px-5 py-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-xl font-bold">{row.name}</h2>
              <p className="text-sm break-all text-ink-muted">{row.url}</p>
              <p className="font-bold tabular-nums">{row.importedAt ? t('asOf', { date: date(row.importedAt), count: row.storeCount }) : t('never')}</p>
              {row.lastError && row.lastErrorAt ? (
                <p className="text-danger">{t('lastError', { date: date(row.lastErrorAt), reason: t(`reasons.${asReason(row.lastError)}`) })}</p>
              ) : null}
            </div>
            <Button variant="secondary" disabled={busy !== null} onClick={() => setConfirm(row)}>
              {busy === row.placeId ? t('importing') : t('reimport')}
            </Button>
          </li>
        ))}
      </ul>
      <Modal open={confirm !== null} onClose={() => setConfirm(null)} title={t('confirmTitle', { mall: confirm?.name ?? '' })}>
        <p>{t('confirmBody')}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            {t('cancel')}
          </Button>
          <Button onClick={() => confirm && void reimport(confirm)}>{t('confirm')}</Button>
        </div>
      </Modal>
      <div
        role="status"
        aria-live="polite"
        className={toast ? 'fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md rounded-2xl border-3 border-peach bg-white px-4 py-3 font-bold text-ink shadow-small' : 'sr-only'}
      >
        {toast}
      </div>
    </div>
  );
}
