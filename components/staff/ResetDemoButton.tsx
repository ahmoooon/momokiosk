'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function ResetDemoButton() {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function reset() {
    setBusy(true);
    try {
      const res = await fetch('/api/staff/reset', { method: 'POST' });
      if (!res.ok) throw new Error(String(res.status));
      const { reservations } = (await res.json()) as { reservations: number };
      setToast({ kind: 'ok', text: t('staff.reset.done', { count: reservations }) });
      router.refresh();
    } catch {
      setToast({ kind: 'error', text: t('staff.reset.failed') });
    }
    setBusy(false);
    setOpen(false);
  }

  return (
    <>
      <Button variant="secondary" onClick={() => { setToast(null); setOpen(true); }}>
        {t('staff.reset.button')}
      </Button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title={t('staff.reset.confirmTitle')}>
        <p>{t('staff.reset.confirmBody')}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button disabled={busy} onClick={reset} className="bg-status-cancelled hover:bg-status-cancelled/90">
            {t('staff.reset.confirm')}
          </Button>
        </div>
      </Modal>
      <div
        role="status"
        aria-live="polite"
        className={
          toast
            ? `fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md border px-4 py-3 shadow-sm ${toast.kind === 'ok' ? 'border-ink bg-ink text-paper' : 'border-status-cancelled bg-paper text-status-cancelled'}`
            : 'sr-only'
        }
      >
        {toast?.text}
      </div>
    </>
  );
}
