'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AvailabilityBadge } from '@/components/kiosk/playground/EventMeta';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { EventAvailability } from '@/lib/rules/event-form';
import { EMPTY_EVENT, EventForm, type EventFormValues } from './EventForm';

export type StaffEventView = {
  id: string;
  title: string;
  whenLabel: string;
  venue: string;
  feeLabel: string;
  availability: EventAvailability;
  isSample: boolean;
  values: EventFormValues;
};

type Editing = { id: string | null; values: EventFormValues } | null;
type Removing = { event: StaffEventView; count: number | null; busy: boolean } | null;

/** Staff list of upcoming and past events with add, edit and remove (M2 spec §6.6). */
export function EventsList({ upcoming, past }: { upcoming: StaffEventView[]; past: StaffEventView[] }) {
  const t = useTranslations('staff.events');
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<Removing>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  function done(text: string, ok = true) {
    setToast({ ok, text });
    router.refresh();
  }

  async function askRemove(event: StaffEventView) {
    setToast(null);
    setRemoving({ event, count: null, busy: false });
    const res = await fetch(`/api/staff/events/${event.id}`).catch(() => null);
    if (res?.status === 404) {
      setRemoving(null);
      return done(t('noLongerThere'), false);
    }
    const body = res?.ok ? ((await res.json()) as { reminders: number }) : null;
    setRemoving((r) => (r && r.event.id === event.id ? { ...r, count: body?.reminders ?? null } : r));
    if (!body) setToast({ ok: false, text: t('failed') });
  }

  async function remove() {
    if (!removing) return;
    setRemoving({ ...removing, busy: true });
    const res = await fetch(`/api/staff/events/${removing.event.id}`, { method: 'DELETE' }).catch(() => null);
    setRemoving(null);
    if (res?.ok) done(t('removed'));
    else if (res?.status === 404) done(t('noLongerThere'), false);
    else done(t('failed'), false);
  }

  const list = (events: StaffEventView[], muted: boolean) => (
    <ul className="flex flex-col rounded-2xl border-3 border-ink bg-white px-4">
      {events.map((e) => (
        <li key={e.id} className={`flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink/15 py-4 last:border-b-0 ${muted ? 'text-ink-muted' : ''}`}>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold">{e.title}</span>
              {e.isSample ? <Badge>{t('sampleTag')}</Badge> : null}
            </p>
            <p>
              {e.whenLabel}
              {e.venue ? `, ${e.venue}` : null}
            </p>
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-semibold tabular-nums">{e.feeLabel}</span>
              <AvailabilityBadge availability={e.availability} />
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setToast(null);
                setEditing({ id: e.id, values: e.values });
              }}
            >
              {t('edit')}
            </Button>
            <Button variant="ghost" onClick={() => void askRemove(e)}>
              {t('remove')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Button
          onClick={() => {
            setToast(null);
            setEditing({ id: null, values: EMPTY_EVENT });
          }}
        >
          {t('add')}
        </Button>
      </div>

      <section aria-labelledby="events-upcoming" className="flex flex-col gap-3">
        <h2 id="events-upcoming" className="text-2xl">
          {t('upcoming')}
        </h2>
        {upcoming.length ? list(upcoming, false) : <p className="rounded-2xl border-3 border-ink bg-white px-4 py-4 text-ink-muted">{t('empty')}</p>}
      </section>
      <section aria-labelledby="events-past" className="flex flex-col gap-3">
        <h2 id="events-past" className="text-2xl">
          {t('past')}
        </h2>
        {past.length ? list(past, true) : <p className="rounded-2xl border-3 border-ink bg-white px-4 py-4 text-ink-muted">{t('pastEmpty')}</p>}
      </section>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? t('edit') : t('add')}>
        {editing ? (
          <EventForm
            key={editing.id ?? 'new'}
            initial={editing.values}
            eventId={editing.id}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              done(t('saved'));
            }}
          />
        ) : null}
      </Modal>

      <Modal open={removing !== null} onClose={() => !removing?.busy && setRemoving(null)} title={t('confirmRemove.title')}>
        <p className="font-semibold">{removing?.event.title}</p>
        <p aria-live="polite">{removing?.count === null || !removing ? '…' : t('confirmRemove.body', { count: removing.count })}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={removing?.busy} onClick={() => setRemoving(null)}>
            {t('confirmRemove.keep')}
          </Button>
          <Button
            disabled={removing?.busy || removing?.count === null}
            onClick={() => void remove()}
            className="bg-danger! text-cream!"
          >
            {t('confirmRemove.confirm')}
          </Button>
        </div>
      </Modal>

      <div
        role="status"
        aria-live="polite"
        className={
          toast
            ? `fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md rounded-2xl border-3 px-4 py-3 font-bold shadow-small ${toast.ok ? 'border-ink bg-ink text-cream' : 'border-peach bg-white text-ink'}`
            : 'sr-only'
        }
      >
        {toast?.text}
      </div>
    </div>
  );
}
