'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldClass } from '@/components/ui/Field';
import type { MenuItem } from '@/lib/db/menu';
import type { MenuCategory } from '@/lib/db/menu-seed';

type Reason = 'input' | 'name' | 'description' | 'price' | 'category' | 'photo';
type Values = { name: string; description: string; price: string; category: MenuCategory; vegetarian: boolean; counterOnly: boolean; photoUrl: string };

/** "/menu/egg-mayo-garlic-mushroom.jpg" → "Egg mayo garlic mushroom". */
const photoName = (url: string) => {
  const s = url.replace(/^\/menu\//, '').replace(/\.jpg$/, '').replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Add or edit one menu item. The server validates (price ≥ 0 with 2 decimals, name ≤ 80, description ≤ 300). */
export function MenuItemForm({
  item,
  category,
  categories,
  photos,
  onSaved,
  onCancel,
}: {
  item: MenuItem | null;
  category: MenuCategory;
  categories: MenuCategory[];
  photos: string[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations('staff.menu');
  const tCats = useTranslations('kiosk.bigBuns.categories');
  const uid = useId();
  const [values, setValues] = useState<Values>(
    item
      ? {
          name: item.name,
          description: item.description,
          price: item.priceMyr.toFixed(2),
          category: item.category,
          vegetarian: item.vegetarian,
          counterOnly: item.counterOnly,
          photoUrl: item.photoUrl ?? '',
        }
      : { name: '', description: '', price: '', category, vegetarian: false, counterOnly: false, photoUrl: '' },
  );
  const [reason, setReason] = useState<Reason | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setText = (field: 'name' | 'description' | 'price' | 'category') => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setReason(null);
    setFormError(null);
    const price = values.price.trim();
    try {
      const res = await fetch(item ? `/api/staff/menu/${item.id}` : '/api/staff/menu', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          category: values.category,
          name: values.name,
          description: values.description,
          // A blank or unreadable price goes as null, which the server refuses with reason "price".
          priceMyr: price === '' ? null : Number(price),
          vegetarian: values.vegetarian,
          counterOnly: values.counterOnly,
          photoUrl: values.photoUrl || null,
        }),
      });
      if (res.ok) {
        setBusy(false);
        return onSaved();
      }
      const body = (await res.json().catch(() => ({}))) as { reason?: Reason };
      if (res.status === 400 && body.reason && body.reason !== 'input') {
        setReason(body.reason);
        document.getElementById(`${uid}-${body.reason}`)?.focus();
      } else {
        setFormError(t(res.status === 404 ? 'noLongerThere' : res.status === 400 ? 'form.errors.input' : 'failed'));
      }
    } catch {
      setFormError(t('failed'));
    }
    setBusy(false);
  }

  const a11y = (field: Reason, hint?: boolean) => ({
    id: `${uid}-${field}`,
    'aria-invalid': reason === field || undefined,
    'aria-describedby': [hint ? `${uid}-${field}-hint` : null, reason === field ? `${uid}-${field}-error` : null].filter(Boolean).join(' ') || undefined,
  });
  const error = (field: Reason) =>
    reason === field ? (
      <p id={`${uid}-${field}-error`} className="text-sm font-bold text-danger">
        {t(`form.errors.${field}`)}
      </p>
    ) : null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-name`} className="font-bold">
          {t('form.name')}
        </label>
        <input {...a11y('name')} className={fieldClass()} value={values.name} onChange={setText('name')} maxLength={80} autoComplete="off" />
        {error('name')}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-description`} className="font-bold">
          {t('form.description')}
        </label>
        <textarea {...a11y('description')} className={`${fieldClass()} min-h-20 py-2`} value={values.description} onChange={setText('description')} maxLength={300} />
        {error('description')}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-price`} className="font-bold">
            {t('form.price')}
          </label>
          <input {...a11y('price', true)} inputMode="decimal" className={`${fieldClass()} tabular-nums`} value={values.price} onChange={setText('price')} autoComplete="off" />
          <p id={`${uid}-price-hint`} className="text-sm text-ink-muted">
            {t('form.priceHint')}
          </p>
          {error('price')}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-category`} className="font-bold">
            {t('form.category')}
          </label>
          <select {...a11y('category')} className={fieldClass()} value={values.category} onChange={setText('category')}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {tCats(c)}
              </option>
            ))}
          </select>
          {error('category')}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <label className="flex min-h-11 items-center gap-3 font-bold">
          <input type="checkbox" className="size-5 accent-ink" checked={values.vegetarian} onChange={(e) => setValues((v) => ({ ...v, vegetarian: e.target.checked }))} />
          {t('form.vegetarian')}
        </label>
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-3 font-bold">
            <input
              type="checkbox"
              className="size-5 accent-ink"
              checked={values.counterOnly}
              aria-describedby={`${uid}-counter-hint`}
              onChange={(e) => setValues((v) => ({ ...v, counterOnly: e.target.checked }))}
            />
            {t('form.counterOnly')}
          </label>
          <p id={`${uid}-counter-hint`} className="ms-8 text-sm text-ink-muted">
            {t('form.counterOnlyHint')}
          </p>
        </div>
      </div>
      <fieldset id={`${uid}-photo`} tabIndex={-1} className="flex flex-col gap-2" aria-invalid={reason === 'photo' || undefined}>
        <legend className="mb-2 font-bold">{t('form.photo')}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {['', ...photos].map((url) => (
            <label key={url || 'none'} className="flex cursor-pointer flex-col items-center gap-1 text-center text-xs font-semibold">
              <input
                type="radio"
                name={`${uid}-photo`}
                value={url}
                checked={values.photoUrl === url}
                onChange={() => setValues((v) => ({ ...v, photoUrl: url }))}
                className="peer sr-only"
              />
              <span className="relative block size-16 overflow-hidden rounded-xl border-2 border-hairline bg-cream peer-checked:border-3 peer-checked:border-ink peer-checked:ring-3 peer-checked:ring-butter peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                {url ? <Image src={url} alt="" fill sizes="64px" className="object-cover" /> : null}
              </span>
              {url ? photoName(url) : t('form.noPhoto')}
            </label>
          ))}
        </div>
        {error('photo')}
      </fieldset>
      {formError ? (
        <p role="alert" className="rounded-xl border-2 border-peach bg-peach/15 px-3 py-2 font-bold">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
          {busy ? t('form.saving') : t('form.save')}
        </Button>
      </div>
    </form>
  );
}
