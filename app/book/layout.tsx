import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

export default async function BookLayout({ children }: LayoutProps<'/book'>) {
  const t = await getTranslations('book');
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-ink text-cream">
        <div className="mx-auto flex w-full max-w-6xl items-baseline justify-between gap-4 px-6 py-4">
          <Link href="/book" className="font-display text-2xl font-extrabold tracking-tight">
            {t('brand')}
          </Link>
          <span className="text-sm">{t('tagline')}</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
      <footer className="mx-auto w-full max-w-6xl px-6 pb-8 text-sm text-ink-muted">
        <Link href="/credits" className="underline underline-offset-4">
          {t('photoCredits')}
        </Link>
      </footer>
    </div>
  );
}
