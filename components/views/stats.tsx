"use client";

import { useMemo, useState } from "react";
import { ChartColumn } from "lucide-react";
import { money, totals, type WalletState } from "@/lib/store";
import { expenseSeries, expensesByCategory, inPeriod, periodStart, PERIOD_LABEL, startOfDay, sumBy, type Period } from "@/lib/stats";
import { useActions } from "../app-actions";
import { CategoryBreakdown, SpendColumns } from "../charts";
import { PageHeader } from "../shell";
import { Button } from "../ui/button";
import { Segmented } from "../ui/segmented";
import { EmptyState, Panel, PanelHeader } from "../ui/misc";

const PERIODS: Period[] = ["7d", "30d", "mes", "todo"];
const DAY = 86_400_000;

export function StatsView({ wallet }: { wallet: WalletState }) {
  const { openNew } = useActions();
  const [period, setPeriod] = useState<Period>("30d");

  const data = useMemo(() => {
    const now = new Date();
    const list = wallet.movements.filter((m) => inPeriod(m, period, now));
    const sums = sumBy(list);
    const expenses = list.filter((m) => m.type === "gasto");
    const start =
      periodStart(period, now) ??
      expenses.reduce<Date>((min, m) => {
        const d = startOfDay(new Date(m.createdAt));
        return d < min ? d : min;
      }, startOfDay(now));
    const days = Math.max(1, Math.round((startOfDay(now).getTime() - start.getTime()) / DAY) + 1);
    const biggest = expenses.reduce<(typeof expenses)[number] | null>((b, m) => (!b || m.amount > b.amount ? m : b), null);
    const cats = expensesByCategory(list);
    const series = expenseSeries(wallet.movements, period, now);
    return { list, sums, days, avg: sums.expenses / days, biggest, cats, series, count: list.length };
  }, [wallet.movements, period]);

  const t = totals(wallet);
  const flowMax = Math.max(data.sums.income, data.sums.expenses, 1);

  return (
    <>
      <PageHeader
        title="Estadísticas"
        description="Cómo se mueve tu dinero en el periodo elegido"
        actions={
          <Segmented
            label="Periodo"
            value={period}
            onChange={setPeriod}
            options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
            className="max-sm:w-full"
            full
          />
        }
      />

      {wallet.movements.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<ChartColumn />}
            title="Todavía no hay datos"
            action={
              <Button variant="primary" onClick={() => openNew()}>
                Registrar un movimiento
              </Button>
            }
          >
            Registra algunos gastos e ingresos y aquí verás tus tendencias, promedios y categorías principales.
          </EmptyState>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          {/* Indicadores del periodo en un solo panel */}
          <Panel className="lg:col-span-12" aria-label="Indicadores del periodo">
            <dl className="grid grid-cols-2 lg:grid-cols-4" data-testid="kpis">
              <Kpi label="Gastado" value={money(data.sums.expenses)} note={data.count === 1 ? "1 movimiento" : `${data.count} movimientos`} />
              <Kpi label="Promedio diario" value={money(data.avg)} note={data.days === 1 ? "en 1 día" : `en ${data.days} días`} />
              <Kpi
                label="Mayor gasto"
                value={data.biggest ? money(data.biggest.amount) : "—"}
                note={data.biggest ? data.biggest.concept : "Sin gastos"}
              />
              <Kpi
                label="Categoría principal"
                value={data.cats[0]?.category ?? "—"}
                note={data.cats[0] ? `${Math.round(data.cats[0].share * 100)} % del gasto` : "Sin gastos"}
              />
            </dl>
          </Panel>

          <Panel className="lg:col-span-8">
            <PanelHeader
              title={`Gasto por ${data.series.unit}`}
              description={data.series.unit === "semana" ? "Semanas de lunes a domingo" : "Toca o pasa el cursor sobre una barra para ver el monto"}
            />
            <div className="px-5 pb-5 pt-6">
              <SpendColumns buckets={data.series.buckets} unit={data.series.unit} height={220} />
            </div>
          </Panel>

          <Panel className="lg:col-span-4">
            <PanelHeader title="Flujo del periodo" description="Ingresos frente a egresos" />
            <div className="space-y-4 px-5 pb-5 pt-5">
              <FlowBar label="Ingresos" value={data.sums.income} max={flowMax} color="var(--pos)" sign="+" />
              <FlowBar label="Egresos" value={data.sums.expenses} max={flowMax} color="var(--warn-mark)" sign="−" />
              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <span className="text-sm text-ink-2">Neto</span>
                <span className={`text-lg font-semibold tabular-nums ${data.sums.income - data.sums.expenses < 0 ? "text-danger" : "text-ink"}`}>
                  {data.sums.income - data.sums.expenses < 0 ? "−" : "+"}
                  {money(Math.abs(data.sums.income - data.sums.expenses))}
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-ink-3">
                Llevas {Math.round(t.percent)} % de tu presupuesto total de {money(wallet.budget)}.
              </p>
            </div>
          </Panel>

          <Panel className="lg:col-span-12">
            <PanelHeader title="Gasto por categoría" description="Toca una categoría para ver sus movimientos" />
            <div className="px-3 pb-3 pt-2">
              {data.cats.length ? (
                <div className="lg:columns-2 lg:gap-8">
                  <CategoryBreakdown rows={data.cats} showCount />
                </div>
              ) : (
                <EmptyState compact icon={<ChartColumn />} title="Sin gastos en este periodo">
                  Elige un periodo más amplio para ver la distribución.
                </EmptyState>
              )}
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0 border-line p-4 even:border-l max-lg:[&:nth-child(n+3)]:border-t lg:border-l lg:p-5 lg:first:border-l-0">
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="mt-1 truncate text-[21px] font-semibold tracking-[-0.025em] text-ink lg:text-[24px]">{value}</dd>
      <dd className="mt-0.5 truncate text-[13px] text-ink-2">{note}</dd>
    </div>
  );
}

function FlowBar({ label, value, max, color, sign }: { label: string; value: number; max: number; color: string; sign: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="flex items-center gap-2 text-ink-2">
          <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />
          {label}
        </span>
        <span className="font-medium tabular-nums text-ink">
          {sign}
          {money(value)}
        </span>
      </div>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-track">
        <div className="h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${(value / max) * 100}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
