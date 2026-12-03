"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Info, Trash2, TriangleAlert, X, type LucideIcon } from "lucide-react";

/**
 * success = acción positiva (verde), warning = gasto / aviso (ámbar),
 * danger = eliminación o límite superado (rojo), info = neutro.
 */
export type ToastVariant = "success" | "warning" | "danger" | "info";

type Toast = {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
  icon?: "trash";
  action?: { label: string; onClick: () => void };
};

type ToastInput = Omit<Toast, "id">;

const ToastContext = createContext<(t: ToastInput) => void>(() => {});
export const useToast = () => useContext(ToastContext);

const DURATION = 3000;

const STYLES: Record<ToastVariant, { bar: string; icon: string; Icon: LucideIcon }> = {
  success: { bar: "bg-pos", icon: "text-pos", Icon: CircleCheck },
  warning: { bar: "bg-warn-mark", icon: "text-warn", Icon: TriangleAlert },
  danger: { bar: "bg-danger-mark", icon: "text-danger", Icon: CircleAlert },
  info: { bar: "bg-ink-3", icon: "text-ink-2", Icon: Info },
};

export function Toaster({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (t: ToastInput) => {
      const id = nextId.current++;
      setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
      setTimeout(() => dismiss(id), DURATION);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      {/* Contenedor no bloqueante: solo cada toast recibe clics */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-3 md:bottom-6 md:right-6 md:left-auto md:items-end md:px-0"
      >
        {toasts.map((t) => {
          const s = STYLES[t.variant];
          const Icon = t.icon === "trash" ? Trash2 : s.Icon;
          return (
            <div
              key={t.id}
              role="status"
              data-testid="toast"
              data-variant={t.variant}
              className="toast-in pointer-events-auto relative flex w-full max-w-[380px] items-start gap-3 overflow-hidden rounded-xl border border-line bg-surface py-3 pl-4 pr-2 text-ink shadow-pop"
            >
              <span aria-hidden className={`absolute inset-y-0 left-0 w-[3px] ${s.bar}`} />
              <Icon aria-hidden className={`mt-px size-[18px] shrink-0 ${s.icon}`} strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-5">{t.title}</p>
                {t.description && <p className="mt-0.5 text-[13px] leading-5 text-ink-2">{t.description}</p>}
              </div>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    dismiss(t.id);
                  }}
                  className="shrink-0 rounded-md px-2 py-1 text-[13px] font-semibold text-accent-text hover:bg-accent-soft"
                >
                  {t.action.label}
                </button>
              )}
              <button
                type="button"
                aria-label="Cerrar aviso"
                onClick={() => dismiss(t.id)}
                className="grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-surface-3 hover:text-ink"
              >
                <X className="size-4" />
              </button>
              <span
                aria-hidden
                className={`toast-timer absolute bottom-0 left-0 h-[2px] w-full origin-left opacity-30 ${s.bar}`}
                style={{ animationDuration: `${DURATION}ms` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
