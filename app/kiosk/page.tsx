import { useTranslations } from 'next-intl';
import { Placeholder } from '@/components/ui/Placeholder';
import { WelcomeLanguages } from './WelcomeLanguages';

export default function Welcome() {
  const t = useTranslations();
  return (
    <div className="flex flex-1 flex-col justify-between gap-12">
      <Placeholder label={t('common.logoPlaceholder')} className="h-[clamp(7rem,14vw,11rem)] w-full max-w-md" />
      <div className="flex flex-col gap-4">
        <h1 className="text-sign font-bold [font-stretch:87.5%]">{t('kiosk.welcome.title')}</h1>
        <p className="max-w-[36ch] text-kiosk-body text-ink-muted">{t('kiosk.welcome.campaign')}</p>
      </div>
      <section className="flex flex-col gap-4 border-t border-ink pt-6">
        <h2 className="text-kiosk-body font-semibold">{t('kiosk.welcome.chooseLanguage')}</h2>
        <WelcomeLanguages label={t('kiosk.welcome.chooseLanguage')} />
      </section>
    </div>
  );
}
