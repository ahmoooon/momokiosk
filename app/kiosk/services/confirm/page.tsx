import { ServicesScreen, type Draft } from '@/components/kiosk/services/ServicesScreen';
import { validateRequest } from '@/lib/rules/requests';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Hotel help with a request prepared by Ask MoMo: `?item=&qty=&notes=`, checked
 * with the request rules (anything invalid starts at the item list). A route of
 * its own, so the plain Hotel help page stays static and prefetches whole.
 */
export default async function ConfirmRequestPage({ searchParams }: PageProps<'/kiosk/services/confirm'>) {
  const p = await searchParams;
  const item = one(p.item);
  let prefill: Draft | null = null;
  if (item) {
    const qty = one(p.qty);
    const valid = validateRequest({ category: item, quantity: qty ? Number(qty) : null, notes: one(p.notes) ?? null });
    if (valid.ok) prefill = { category: valid.value.category, quantity: valid.value.quantity ?? 0, notes: valid.value.notes ?? '' };
  }
  return <ServicesScreen prefill={prefill} />;
}
