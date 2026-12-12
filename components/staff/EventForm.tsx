'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { EVENT_AVAILABILITY } from '@/lib/rules/event-form';

/** The form as strings, exactly what eventFormSchema parses; times are KL `datetime-local` values. */
export type EventFormValues = {
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  feeMyr: string;
  requirements: string;
  registrationUrl: string;
  availability: string;
};

export const EMPTY_EVENT: EventFormValues = {
  title: '',
  description: '',
  venue: '',
  startsAt: '',
  endsAt: '',
  feeMyr: '',
  requirements: '',
  registrationUrl: '',
  availability: 'open',
};

type Field = keyof EventFormValues;
const control = 'min-h-11 w-full rounded-input border-3 border-ink bg-white px-3 text-base aria-invalid:border-danger aria-invalid:bg-peach/15';

/** Add or edit a Playground event. The server validates; its field errors show beside each field. */
export function EventForm({
  initial,
  eventId,
  onSaved,
  onCancel,
}: {
  initial: EventFormValues;
  eventId: string | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations('staff.events');
  const tCommon = useTranslations('common');
  const tAvailability = useTranslations('kiosk.playground.availability');
  const uid = useId();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Set<string>>(new Set());
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: Field) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [field]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const res = await fetch(eventId ? `/api/staff/events/${eventId}` : '/api/staff/events', {
        method: eventId ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (res.ok) {
        setBusy(false);
        return onSaved();
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string; fields?: string[] };
      if (res.status === 400 && body.fields) {
        setErrors(new Set(body.fields));
        // Move focus to the first field with a problem.
        const first = (Object.keys(EMPTY_EVENT) as Field[]).find((f) => body.fields!.includes(f));
        if (first) document.getElementById(`${uid}-${first}`)?.focus();
      } else {
        setFormError(t(res.status === 404 ? 'noLongerThere' : 'failed'));
      }
    } catch {
      setFormError(t('failed'));
    }
    setBusy(false);
  }

  function field(name: Field, label: string, input: (props: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode, hint?: string) {
    const id = `${uid}-${name}`;
    const invalid = errors.has(name);
    const describedBy = [hint ? `${id}-hint` : null, invalid ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="font-bold">
          {label}
        </label>
        {input({ id, 'aria-invalid': invalid || undefined, 'aria-describedby': describedBy })}
        {hint ? (
          <p id={`${id}-hint`} className="text-sm text-ink-muted">
            {hint}
          </p>
        ) : null}
        {invalid ? (
          <p id={`${id}-error`} className="text-sm font-bold text-danger">
            {t(`form.errors.${name}`)}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {field('title', t('form.title'), (p) => <input {...p} className={control} value={values.title} onChange={set('title')} maxLength={120} />)}
      {field('description', t('form.description'), (p) => (
        <textarea {...p} className={`${control} min-h-24 py-2`} value={values.description} onChange={set('description')} maxLength={2000} />
      ))}
      {field('venue', t('form.venue'), (p) => <input {...p} className={control} value={values.venue} onChange={set('venue')} maxLength={120} />)}
      <div className="grid gap-5 sm:grid-cols-2">
        {field('startsAt', t('form.startsAt'), (p) => (
          <input {...p} type="datetime-local" className={control} value={values.startsAt} onChange={set('startsAt')} />
        ))}
        {field(
          'endsAt',
          t('form.endsAt'),
          (p) => <input {...p} type="datetime-local" className={control} value={values.endsAt} onChange={set('endsAt')} />,
          t('form.endsHint'),
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {field(
          'feeMyr',
          t('form.fee'),
          (p) => <input {...p} inputMode="decimal" className={`${control} tabular-nums`} value={values.feeMyr} onChange={set('feeMyr')} />,
          t('form.feeHint'),
        )}
        {field('availability', t('form.availability'), (p) => (
          <select {...p} className={control} value={values.availability} onChange={set('availability')}>
            {EVENT_AVAILABILITY.map((a) => (
              <option key={a} value={a}>
                {tAvailability(a)}
              </option>
            ))}
          </select>
        ))}
      </div>
      {field('requirements', t('form.requirements'), (p) => (
        <input {...p} className={control} value={values.requirements} onChange={set('requirements')} maxLength={500} />
      ))}
      {field(
        'registrationUrl',
        t('form.registrationUrl'),
        (p) => <input {...p} type="url" inputMode="url" className={control} value={values.registrationUrl} onChange={set('registrationUrl')} />,
        t('form.registrationHint'),
      )}
      {formError ? (
        <p role="alert" className="rounded-xl border-2 border-peach bg-white px-3 py-2 font-bold">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {tCommon('cancel')}
        </Button>
        <Button type="submit" disabled={busy} aria-busy={busy}>
          {busy ? t('saving') : t('save')}
        </Button>
      </div>
    </form>
  );
}
