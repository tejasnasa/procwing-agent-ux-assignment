"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

export interface SheetProps {
  open: boolean;
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** Small right-hand sheet (dialog) used for light flows such as Start follow-up info. */
export function Sheet({ open, title, eyebrow, onClose, children, footer }: SheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const previous = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previous.current = (document.activeElement as HTMLElement | null) ?? null;
    const t = window.setTimeout(() => closeRef.current?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      if (previous.current && document.contains(previous.current)) previous.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="pw-ask-backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="pw-ask-panel pw-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="pw-ask-panel__head">
          <div>
            {eyebrow ? <p className="pw-eyebrow">{eyebrow}</p> : null}
            <h2 className="pw-ask-panel__title">{title}</h2>
          </div>
          <button ref={closeRef} type="button" className="pw-icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="pw-ask-panel__body">{children}</div>
        {footer ? <footer className="pw-ask-panel__foot">{footer}</footer> : null}
      </aside>
    </>
  );
}
