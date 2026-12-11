import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

export default async function BookLayout({ children }: LayoutProps<'/book'>) {
  const t = await getTranslations('book');
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-hairline">
        <div className="mx-auto flex w-full max-w-6xl items-baseline justify-between gap-4 px-6 py-4">
          <Link href="/book" className="text-lg font-bold [font-stretch:87.5%]">
            {t('brand')}
          </Link>
          <span className="text-sm text-ink-muted">{t('tagline')}</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
    </div>
  );
}
