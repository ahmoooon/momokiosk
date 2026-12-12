import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import { PHOTO_LIST } from '@/lib/photos';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('credits');
  return { title: t('title') };
}

/** Attribution for every stand-in photo (CC BY and CC BY-SA require it). */
export default async function CreditsPage() {
  const t = await getTranslations('credits');
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-6 py-12">
      <h1 className="text-5xl">{t('title')}</h1>
      <p className="text-lg">{t('intro')}</p>
      <ul className="flex flex-col gap-4">
        {PHOTO_LIST.map((p) => (
          <li key={p.src500} className="grid grid-cols-[8rem_1fr] items-center gap-5 rounded-tile border-3 border-ink bg-white p-3">
            <Image src={p.src500} alt={p.alt} width={128} height={90} className="h-[90px] w-32 rounded-xl object-cover" />
            <div className="flex flex-col gap-1">
              <p className="font-display text-xl font-extrabold">{p.title}</p>
              <p>{t('by', { author: p.author })}</p>
              <p className="flex flex-wrap gap-4">
                <a href={p.sourceUrl} className="underline underline-offset-4" rel="noreferrer" target="_blank">
                  {t('source')}
                </a>
                {p.licenceUrl ? (
                  <a href={p.licenceUrl} className="underline underline-offset-4" rel="noreferrer license" target="_blank">
                    {p.licence}
                  </a>
                ) : (
                  <span>{p.licence}</span>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
