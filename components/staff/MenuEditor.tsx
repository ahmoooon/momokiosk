'use client';

import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { MenuItem } from '@/lib/db/menu';
import type { MenuCategory } from '@/lib/db/menu-seed';
import { MONEY_FORMAT } from '@/lib/i18n/format';
import { MenuItemForm } from './MenuItemForm';

type Editing = { item: MenuItem | null; category: MenuCategory };

/**
 * The Big Buns menu by section: a Sold out / Available switch on every item
 * (it flips at once and rolls back if the save fails), Edit, Remove, and Add
 * per section (M5 spec §5.4).
 */
export function MenuEditor({ items, categories, photos }: { items: MenuItem[]; categories: MenuCategory[]; photos: string[] }) {
  const t = useTranslations('staff.menu');
  const tCats = useTranslations('kiosk.bigBuns.categories');
  const tBigBuns = useTranslations('kiosk.bigBuns');
  const format = useFormatter();
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<MenuItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // Switch positions the guest-facing menu hasn't caught up with yet; they belong to this `items` snapshot only.
  const [pending, setPending] = useState<{ base: MenuItem[]; map: Map<string, boolean> }>({ base: items, map: new Map() });
  const overrides = pending.base === items ? pending.map : new Map<string, boolean>();

  async function setAvailable(item: MenuItem, available: boolean) {
    setToast(null);
    setPending({ base: items, map: new Map(overrides).set(item.id, available) });
    try {
      const res = await fetch(`/api/staff/menu/${item.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ available }) });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      setPending((p) => {
        const map = new Map(p.map);
        map.delete(item.id);
        return { base: p.base, map };
      });
      setToast(t('failed'));
    }
    router.refresh();
  }

  async function remove(item: MenuItem) {
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(`/api/staff/menu/${item.id}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) setToast(t('failed'));
    } catch {
      setToast(t('failed'));
    }
    setBusy(false);
    setRemoving(null);
    router.refresh();
  }

  const money = (n: number) => t('price', { amount: format.number(n, MONEY_FORMAT) });

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label={t('sections')}>
        <ul className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <li key={c}>
              <a href={`#staff-menu-${c}`} className="inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-white px-4 text-sm font-bold transition-colors hover:bg-butter">
                {tCats(c)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {categories.map((c) => {
        const inCategory = items.filter((i) => i.category === c);
        return (
          <section key={c} aria-labelledby={`staff-menu-${c}`} className="flex scroll-mt-6 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id={`staff-menu-${c}`} className="text-2xl">
                {tCats(c)}
              </h2>
              <Button variant="butter" onClick={() => setEditing({ item: null, category: c })}>
                {t('addTo', { category: tCats(c) })}
              </Button>
            </div>
            <ul className="overflow-hidden rounded-card border-3 border-ink bg-white">
              {inCategory.length === 0 ? <li className="p-5 text-ink-muted">{t('empty')}</li> : null}
              {inCategory.map((item) => {
                const available = overrides.get(item.id) ?? item.available;
                return (
                  <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-hairline p-3 last:border-b-0 sm:flex-nowrap">
                    <span className="relative block size-14 shrink-0 overflow-hidden rounded-xl border-2 border-ink bg-cream">
                      {item.photoUrl ? <Image src={item.photoUrl} alt="" fill sizes="56px" className="object-cover" /> : null}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold">{item.name}</h3>
                        {item.vegetarian ? <Tag tone="bg-sage">{tBigBuns('vegetarian')}</Tag> : null}
                        {item.counterOnly ? <Tag tone="bg-cream">{t('counterOnly')}</Tag> : null}
                        {!available ? <Tag tone="bg-peach">{t('soldOut')}</Tag> : null}
                      </div>
                      {item.description ? <p className="truncate text-sm text-ink-muted">{item.description}</p> : null}
                    </div>
                    <p className="shrink-0 font-bold tabular-nums">{money(item.priceMyr)}</p>
                    <div className="flex shrink-0 items-center gap-2">
                      <AvailableSwitch label={t('available')} checked={available} onChange={(next) => void setAvailable(item, next)} />
                      <Button variant="secondary" onClick={() => setEditing({ item, category: item.category })}>
                        {t('edit')}
                      </Button>
                      <Button variant="ghost" onClick={() => setRemoving(item)}>
                        {t('remove')}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.item ? t('editTitle') : t('addTitle')}>
        {editing ? (
          <MenuItemForm
            key={editing.item?.id ?? `new-${editing.category}`}
            item={editing.item}
            category={editing.category}
            categories={categories}
            photos={photos}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              router.refresh();
            }}
          />
        ) : null}
      </Modal>

      <Modal open={removing !== null} onClose={() => !busy && setRemoving(null)} title={t('removeTitle', { name: removing?.name ?? '' })}>
        <p>{t('removeBody')}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => setRemoving(null)}>
            {t('keep')}
          </Button>
          <Button disabled={busy} onClick={() => removing && void remove(removing)} className="bg-danger! text-cream!">
            {t('removeConfirm')}
          </Button>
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

function Tag({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-bold ${tone}`}>{children}</span>;
}

/** A labelled on/off switch: on = available to order at the kiosk. Flips on press (no wait for the server). */
function AvailableSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-bold"
    >
      <span
        aria-hidden="true"
        className={`relative inline-block h-7 w-12 rounded-full border-2 border-ink transition-colors duration-150 ${checked ? 'bg-sage' : 'bg-cream'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-5 rounded-full border-2 border-ink bg-white transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] ${checked ? 'translate-x-5' : ''}`}
        />
      </span>
      {label}
    </button>
  );
}
