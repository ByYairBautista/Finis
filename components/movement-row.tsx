"use client";

import { money, type Movement } from "@/lib/store";
import { CategoryIcon } from "./category";
import { useActions } from "./app-actions";

const timeFmt = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit" });
const dateFmt = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" });

export function Amount({ m, className = "" }: { m: Movement; className?: string }) {
  return (
    <span className={`whitespace-nowrap tabular-nums ${m.type === "ingreso" ? "text-pos" : "text-ink"} ${className}`}>
      {m.type === "ingreso" ? "+" : "−"}
      {money(m.amount)}
    </span>
  );
}

/** Fila táctil: toda la fila abre la edición (móvil y tablet, y listas cortas) */
export function MovementRow({ m, showDate = false }: { m: Movement; showDate?: boolean }) {
  const { openEdit, lastAddedId } = useActions();
  const d = new Date(m.createdAt);
  return (
    <li className={lastAddedId === m.id ? "row-flash rounded-xl" : ""}>
      <button
        type="button"
        onClick={() => openEdit(m)}
        aria-label={`${m.concept}, ${m.category}, ${m.type === "ingreso" ? "ingreso" : "gasto"} de ${money(m.amount)}. Editar`}
        className="flex min-h-[60px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2 active:bg-surface-3"
      >
        <CategoryIcon category={m.category} type={m.type} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{m.concept}</p>
          <p className="truncate text-[13px] text-ink-3">
            {m.category}
            <span aria-hidden className="mx-1.5 text-line-strong">/</span>
            {showDate ? `${dateFmt.format(d)}, ${timeFmt.format(d)}` : timeFmt.format(d)}
          </p>
        </div>
        <Amount m={m} className="text-sm font-semibold" />
      </button>
    </li>
  );
}
