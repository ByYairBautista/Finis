"use client";

import { useMemo } from "react";
import { Pencil } from "lucide-react";
import { levelFor, money, totals, type WalletState } from "@/lib/store";
import { expensesByCategory, inPeriod } from "@/lib/stats";
import { categoryColor } from "./category";
import { useActions } from "./app-actions";
import { Button } from "./ui/button";
import { BudgetStatus, Panel } from "./ui/misc";

/**
 * Medidor del presupuesto: una sola barra dividida por categoría de gasto,
 * con la marca del umbral de alerta. Es el elemento central del Resumen.
 */
export function BudgetMeter({ wallet, threshold, className = "" }: { wallet: WalletState; threshold: number; className?: string }) {
  const { openBudget } = useActions();
  const t = totals(wallet);
  const level = levelFor(t.percent, threshold);
  const cats = useMemo(() => expensesByCategory(wallet.movements), [wallet.movements]);

  // Si se excede el presupuesto, los segmentos se escalan al total gastado
  const scale = Math.max(wallet.budget, t.expenses) || 1;
  const recent = useMemo(() => {
    const sum = (p: "hoy" | "7d") =>
      wallet.movements.filter((m) => m.type === "gasto" && inPeriod(m, p)).reduce((s, m) => s + m.amount, 0);
    const week = sum("7d");
    return { today: sum("hoy"), week, perDay: week / 7 };
  }, [wallet.movements]);
  const pace = recent.perDay > 0 && t.remaining > 0 ? { perDay: recent.perDay, days: Math.floor(t.remaining / recent.perDay) } : null;

  return (
    <Panel className={`flex flex-col p-5 ${className}`} aria-labelledby="budget-title">
      <div className="flex items-center gap-3">
        <h2 id="budget-title" className="text-[15px] font-semibold tracking-[-0.01em]">
          Presupuesto
        </h2>
        <BudgetStatus level={level} />
        <Button variant="ghost" size="sm" onClick={openBudget} data-testid="edit-budget" aria-label="Editar límite" className="ml-auto -mr-2">
          <Pencil />
          <span className="max-sm:hidden">Editar límite</span>
        </Button>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <p className="min-w-0 text-sm text-ink-2">
          <span className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{money(t.expenses)}</span>
          <span className="block sm:ml-1.5 sm:inline">gastados de {money(wallet.budget)}</span>
        </p>
        <p data-testid="budget-percent" className="shrink-0 whitespace-nowrap text-[22px] font-semibold tracking-[-0.02em] text-ink">
          {Math.round(t.percent)} %
        </p>
      </div>

      <div className="relative mt-3 pb-6">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(t.percent, 100))}
          aria-label={`Presupuesto consumido: ${Math.round(t.percent)} %`}
          className="flex h-3 w-full overflow-hidden rounded-full bg-track"
        >
          {cats.map((c, i) => (
            <div
              key={c.category}
              title={`${c.category}: ${money(c.total)}`}
              className="h-full transition-[width] duration-500 ease-out first:rounded-l-full"
              style={{
                width: `${(c.total / scale) * 100}%`,
                backgroundColor: categoryColor(c.category),
                boxShadow: i < cats.length - 1 ? "2px 0 0 0 var(--surface)" : undefined,
                marginRight: i < cats.length - 1 ? 2 : 0,
              }}
            />
          ))}
        </div>
        {/* Marca del umbral de alerta */}
        <div aria-hidden className="absolute top-[-3px] h-[18px] w-px bg-ink-2" style={{ left: `${(threshold / 100) * (wallet.budget / scale) * 100}%` }} />
        <span
          className="absolute top-[19px] -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-ink-3"
          style={{ left: `${(threshold / 100) * (wallet.budget / scale) * 100}%` }}
        >
          Alerta {threshold} %
        </span>
        {t.expenses > wallet.budget && (
          <>
            <div aria-hidden className="absolute top-[-3px] h-[18px] w-0.5 bg-danger" style={{ left: `${(wallet.budget / scale) * 100}%` }} />
            <span className="absolute right-0 top-[19px] text-[11px] font-medium text-danger">Límite</span>
          </>
        )}
      </div>

      {cats.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Gasto por categoría">
          {cats.map((c) => (
            <li key={c.category} className="flex items-center gap-1.5 text-[13px] text-ink-2">
              <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: categoryColor(c.category) }} />
              {c.category}
              <span className="tabular-nums text-ink-3">{money(c.total)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[13px] text-ink-3">Tus gastos aparecerán aquí, divididos por categoría.</p>
      )}

      <div className="mt-auto pt-5" />
      <dl className="grid grid-cols-3 gap-3 border-t border-line pt-4 [&_dd]:mt-0.5 [&_dd]:text-[15px] [&_dd]:font-semibold [&_dd]:tabular-nums [&_dd]:text-ink [&_dt]:text-[12px] [&_dt]:text-ink-3">
        <div>
          <dt>{t.remaining >= 0 ? "Te quedan" : "Excedido"}</dt>
          <dd data-testid="budget-remaining" className={t.remaining < 0 ? "!text-danger" : ""}>
            {t.remaining >= 0 ? money(t.remaining) : money(-t.remaining)}
          </dd>
        </div>
        <div>
          <dt>Gastado hoy</dt>
          <dd>{money(recent.today)}</dd>
        </div>
        <div>
          <dt>Últimos 7 días</dt>
          <dd>{money(recent.week)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[13px] text-ink-3">
        {t.remaining < 0
          ? `Superaste tu límite por ${money(-t.remaining)}. Considera ajustar el presupuesto o tus gastos.`
          : pace
            ? `A tu ritmo de ${money(pace.perDay)} al día, te alcanza para ${pace.days === 1 ? "1 día" : `${pace.days} días`}.`
            : "Sin gastos en los últimos 7 días."}
      </p>
    </Panel>
  );
}
