import type { Metadata } from 'next';
import { KioskShell } from '@/components/kiosk/KioskShell';

export const metadata: Metadata = { manifest: '/kiosk.webmanifest' };

export default function KioskLayout({ children }: LayoutProps<'/kiosk'>) {
  return <KioskShell>{children}</KioskShell>;
}
