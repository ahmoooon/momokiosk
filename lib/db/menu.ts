import type { MenuItemInput } from '../rules/menu-form.ts';
import { getServiceClient } from './client.ts';
import { MENU_CATEGORIES, type MenuCategory } from './menu-seed.ts';

/** Big Buns menu and settings (M5 spec §5.1–5.4). Server-only, service role. */
export type MenuItem = {
  id: string;
  code: string | null;
  category: MenuCategory;
  name: string;
  description: string;
  priceMyr: number;
  vegetarian: boolean;
  available: boolean;
  counterOnly: boolean;
  photoUrl: string | null;
  photoCredit: string | null;
  sortOrder: number;
};
export type BigBunsSettings = { opensAt: string; closesAt: string; promo: string };

const COLUMNS = 'id, code, category, name, description, price_myr, dietary, available, counter_only, photo_url, photo_credit, sort_order';
type Row = {
  id: string;
  code: string | null;
  category: string;
  name: string;
  description: string;
  price_myr: number;
  dietary: string[];
  available: boolean;
  counter_only: boolean;
  photo_url: string | null;
  photo_credit: string | null;
  sort_order: number;
};

const categoryRank = (c: string) => {
  const i = (MENU_CATEGORIES as readonly string[]).indexOf(c);
  return i === -1 ? MENU_CATEGORIES.length : i;
};

function toMenuItem(r: Row): MenuItem {
  return {
    id: r.id,
    code: r.code,
    category: r.category as MenuCategory,
    name: r.name,
    description: r.description,
    priceMyr: Number(r.price_myr),
    vegetarian: r.dietary.includes('vegetarian'),
    available: r.available,
    counterOnly: r.counter_only,
    photoUrl: r.photo_url,
    photoCredit: r.photo_credit,
    sortOrder: r.sort_order,
  };
}

/** Every item, in menu order (category order, then sort order, then name). */
export async function getMenu(): Promise<MenuItem[]> {
  const { data, error } = await getServiceClient().from('menu_items').select(COLUMNS);
  if (error) throw new Error(`menu read failed: ${error.code}`);
  return data
    .map(toMenuItem)
    .sort((a, b) => categoryRank(a.category) - categoryRank(b.category) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

const hhmm = (t: string) => t.slice(0, 5);

export async function getBigBunsSettings(): Promise<BigBunsSettings> {
  const { data, error } = await getServiceClient().from('big_buns_settings').select('opens_at, closes_at, promo').eq('id', 1).single();
  if (error) throw new Error(`big buns settings read failed: ${error.code}`);
  return { opensAt: hhmm(data.opens_at), closesAt: hhmm(data.closes_at), promo: data.promo };
}

export async function updateBigBunsSettings(s: BigBunsSettings): Promise<void> {
  const { error } = await getServiceClient()
    .from('big_buns_settings')
    .update({ opens_at: s.opensAt, closes_at: s.closesAt, promo: s.promo })
    .eq('id', 1);
  if (error) throw new Error(`big buns settings update failed: ${error.code}`);
}

function toRow(i: MenuItemInput) {
  return {
    category: i.category,
    name: i.name,
    description: i.description,
    price_myr: i.priceMyr,
    dietary: i.vegetarian ? ['vegetarian'] : [],
    counter_only: i.counterOnly,
    photo_url: i.photoUrl,
    // Only the bundled menu photos can be chosen, and they all come from MoMo's menu.
    photo_credit: i.photoUrl ? "Photo: MoMo's menu" : null,
  };
}

/** New items go to the end of their category. */
export async function createMenuItem(input: MenuItemInput): Promise<string> {
  const db = getServiceClient();
  const last = await db.from('menu_items').select('sort_order').eq('category', input.category).order('sort_order', { ascending: false }).limit(1);
  if (last.error) throw new Error(`menu sort read failed: ${last.error.code}`);
  const { data, error } = await db
    .from('menu_items')
    .insert({ ...toRow(input), sort_order: (last.data[0]?.sort_order ?? 0) + 1 })
    .select('id')
    .single();
  if (error) throw new Error(`menu insert failed: ${error.code}`);
  return data.id;
}

export async function updateMenuItem(id: string, input: MenuItemInput): Promise<boolean> {
  const { data, error } = await getServiceClient().from('menu_items').update(toRow(input)).eq('id', id).select('id');
  if (error) throw new Error(`menu update failed: ${error.code}`);
  return data.length > 0;
}

export async function setAvailable(id: string, available: boolean): Promise<boolean> {
  const { data, error } = await getServiceClient().from('menu_items').update({ available }).eq('id', id).select('id');
  if (error) throw new Error(`menu availability update failed: ${error.code}`);
  return data.length > 0;
}

/** Past orders keep their name and price snapshot (order_items.menu_item_id becomes null). */
export async function deleteMenuItem(id: string): Promise<boolean> {
  const { data, error } = await getServiceClient().from('menu_items').delete().eq('id', id).select('id');
  if (error) throw new Error(`menu delete failed: ${error.code}`);
  return data.length > 0;
}
