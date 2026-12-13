import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { MallDirectories, type MallDirectoryRow } from '@/components/staff/MallDirectories';
import { isStaff } from '@/lib/auth/staff-session';
import { listDirectories } from '@/lib/db/malls';
import { directorySources } from '@/lib/malls/directories';
import { isMapsFake } from '@/lib/maps/google';

/** Staff see when each official mall directory was saved and can re-import it (M6 spec §5.8). */
export default async function StaffMallsPage() {
  if (!(await isStaff())) redirect('/staff/login');
  const [t, saved] = await Promise.all([getTranslations('staff.malls'), listDirectories()]);
  const byId = new Map(saved.map((d) => [d.placeId, d]));
  const rows: MallDirectoryRow[] = directorySources(isMapsFake()).map((src) => {
    const d = byId.get(src.placeId);
    return {
      placeId: src.placeId,
      name: src.name,
      url: src.url,
      importedAt: d?.importedAt ?? null,
      storeCount: d?.storeCount ?? 0,
      lastError: d?.lastError ?? null,
      lastErrorAt: d?.lastErrorAt ?? null,
    };
  });
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl">{t('title')}</h1>
        <p className="text-ink-muted">{t('intro')}</p>
      </div>
      <MallDirectories rows={rows} />
    </div>
  );
}
