import { KioskShell } from '@/components/kiosk/KioskShell';

export default function KioskLayout({ children }: LayoutProps<'/kiosk'>) {
  return <KioskShell>{children}</KioskShell>;
}
