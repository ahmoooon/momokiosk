'use client';

import { useTranslations } from 'next-intl';
import type { MenuItem } from '@/lib/db/menu';
import { MENU_CATEGORIES, type MenuCategory } from '@/lib/db/menu-seed';
import type { Basket } from './useBasket';
import { MenuItemCard } from './MenuItemCard';
import { prefersReducedMotion } from './fly-to-basket';
import styles from './big-buns.module.css';

const sectionId = (c: MenuCategory) => `menu-${c}`;

/** Category chips (they scroll to their section) and the menu, one ordered list per category. */
export function MenuList({ menu, basket, onAdd }: { menu: MenuItem[]; basket: Basket; onAdd: (item: MenuItem, button: HTMLElement) => void }) {
  const t = useTranslations('kiosk.bigBuns');
  const groups = MENU_CATEGORIES.map((c) => ({ category: c, items: menu.filter((i) => i.category === c) })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-8">
      <nav
        aria-label={t('sections')}
        className="sticky top-0 z-20 -mx-[clamp(1.5rem,4vw,3.5rem)] border-b-3 border-ink bg-cream px-[clamp(1.5rem,4vw,3.5rem)] py-3"
      >
        <ul className={`${styles.chips} flex gap-2 overflow-x-auto`}>
          {groups.map(({ category }) => (
            <li key={category} className="shrink-0">
              <button
                type="button"
                className="min-h-14 rounded-full border-3 border-ink bg-white px-5 text-kiosk-small font-bold whitespace-nowrap transition-colors duration-150 active:bg-butter"
                onClick={() =>
                  document.getElementById(sectionId(category))?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
                }
              >
                {t(`categories.${category}`)}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {groups.map(({ category, items }) => (
        <section key={category} aria-labelledby={sectionId(category)} className="flex flex-col gap-4">
          <h2 id={sectionId(category)} className="scroll-mt-28 text-kiosk-title font-semibold">
            {t(`categories.${category}`)}
          </h2>
          <ol className="flex flex-col gap-3">
            {items.map((item) => (
              <MenuItemCard
                key={item.id}
                item={item}
                quantity={basket.quantityOf(item.id)}
                canAdd={basket.canAdd(item.id)}
                onAdd={(button) => onAdd(item, button)}
                onSet={(q) => basket.set(item.id, q)}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
