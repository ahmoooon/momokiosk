import type { ReactNode } from 'react';

/**
 * Directory-board tile: coloured icon plate, label, optional note. Disabled
 * tiles are greyed but keep their icon colour so each service stays recognisable.
 */
export function Tile({
  icon,
  hueClass,
  label,
  note,
  disabled = false,
  onClick,
}: {
  icon: ReactNode;
  hueClass: string;
  label: string;
  note?: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={
        'group flex min-h-28 w-full items-center gap-4 border border-hairline p-4 text-start transition-colors duration-150 ' +
        (disabled ? 'cursor-not-allowed bg-surface' : 'bg-paper active:bg-surface hover:bg-surface')
      }
    >
      <span className={`flex size-14 shrink-0 items-center justify-center rounded-[4px] text-paper ${hueClass}`}>
        <span className="size-8">{icon}</span>
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className={`text-kiosk-body font-semibold ${disabled ? 'text-ink-muted' : 'text-ink'}`}>{label}</span>
        {note ? <span className="text-kiosk-small text-ink-muted">{note}</span> : null}
      </span>
    </button>
  );
}
