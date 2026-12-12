'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

/**
 * Native <dialog> modal: showModal() traps focus, Escape closes, focus returns
 * to the opener. `onClose` fires for Escape and for any programmatic close.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  dismissible?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissible) onClose();
      }}
      className="modal m-auto w-[min(92vw,44rem)] rounded-card border-3 border-ink bg-cream p-0 text-ink shadow-slab"
    >
      {open ? (
        <div className="flex flex-col gap-6 p-8">
          <h2 id={titleId} className="text-kiosk-title">
            {title}
          </h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
