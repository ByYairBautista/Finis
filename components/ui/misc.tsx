import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { AlertLevel } from "@/lib/store";

/** Panel base: superficie con borde fino y sombra muy sutil para profundidad */
export function Panel({
  children,
  className = "",
  as: Tag = "section",
  ...rest
}: React.HTMLAttributes<HTMLElement> & { as?: "section" | "div" | "article" }) {
  return (
    <Tag className={`rounded-2xl border border-line bg-surface shadow-sm ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function PanelHeader({
  title,
  description,
  action,
  className = "",
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between gap-3 px-5 pt-4 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const STATUS: Record<AlertLevel, { label: string; cls: string; Icon: typeof CircleCheck }> = {
  0: { label: "En rango", cls: "bg-pos-soft text-pos", Icon: CircleCheck },
  1: { label: "Cerca del límite", cls: "bg-warn-soft text-warn", Icon: TriangleAlert },
  2: { label: "Límite superado", cls: "bg-danger-soft text-danger", Icon: CircleAlert },
};

/** Estado del presupuesto: siempre icono + texto, nunca solo color */
export function BudgetStatus({ level, className = "" }: { level: AlertLevel; className?: string }) {
  const s = STATUS[level];
  return (
    <span
      data-testid="budget-status"
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium ${s.cls} ${className}`}
    >
      <s.Icon aria-hidden className="size-3.5" />
      {s.label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  compact = false,
}: {
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "px-4 py-10" : "px-8 py-16"}`}>
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-surface-3 text-ink-3 [&_svg]:size-5">{icon}</div>
      <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{title}</p>
      {children && <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-[5px] border border-current/20 px-1 font-sans text-[11px] font-medium opacity-70">
      {children}
    </kbd>
  );
}
