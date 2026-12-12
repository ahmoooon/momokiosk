'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import styles from './start.module.css';

/**
 * A start-screen control that opens a full-screen sheet (native modal dialog:
 * focus is trapped, Escape closes, focus returns to the button).
 */
export function SheetButton({
  className,
  style,
  content,
  title,
  header,
  children,
}: {
  className: string;
  style?: React.CSSProperties;
  /** What the button shows; its text is the button's name. */
  content: ReactNode;
  title: string;
  header: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations('common');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button type="button" className={className} style={style} onClick={() => setOpen(true)}>
        {content}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className={styles.sheet}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      >
        {open ? (
          <>
            <div className={styles.sheetHead}>
              {header}
              <button type="button" aria-label={t('close')} onClick={() => setOpen(false)} className={`round-btn ${styles.sheetClose}`}>
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className={styles.sheetBody}>
              <h2 id={titleId}>{title}</h2>
              {children}
            </div>
          </>
        ) : null}
      </dialog>
    </>
  );
}
