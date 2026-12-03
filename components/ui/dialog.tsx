"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "./button";

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md";
  /** En móvil se muestra como hoja inferior */
  sheet?: boolean;
  testId?: string;
};

/** Diálogo modal nativo: foco atrapado, Esc para cerrar y clic fuera para descartar */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", sheet = false, testId }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="app-dialog"
      data-size={size}
      data-sheet={sheet}
      data-testid={testId}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          {sheet && <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong sm:hidden" />}
          <header className="flex items-start gap-3 px-6 pb-1.5 pt-5 sm:px-7 sm:pt-6">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-[18px] font-semibold tracking-[-0.015em] text-ink">
                {title}
              </h2>
              {description && (
                <div id={descId} className="mt-1 text-sm leading-relaxed text-ink-2">
                  {description}
                </div>
              )}
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Cerrar" onClick={onClose} className="-mr-2 -mt-1">
              <X />
            </Button>
          </header>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-7">{children}</div>}
          {footer && (
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2 px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  );
}
