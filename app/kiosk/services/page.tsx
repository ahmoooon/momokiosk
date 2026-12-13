import { ServicesScreen } from '@/components/kiosk/services/ServicesScreen';

/** Hotel help (M2 spec §6.2). Static, so it prefetches whole and opens at once. */
export default function ServicesPage() {
  return <ServicesScreen prefill={null} />;
}
