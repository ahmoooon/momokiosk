import { LoadingState } from '@/components/ui/LoadingState';

/**
 * Lets kiosk links navigate the instant they are tapped: Next prefetches this
 * shell for dynamic pages, so the old screen leaves at once. The dots only
 * fade in after 300 ms, so a fast page never flashes them.
 */
export default function KioskLoading() {
  return (
    <div className="appear-late grid flex-1 place-items-center">
      <LoadingState />
    </div>
  );
}
