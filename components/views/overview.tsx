"use client";

import { useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, Inbox, Plus, Repeat2 } from "lucide-react";
import { CATEGORIES, money, totals, type WalletState } from "@/lib/store";
import { expenseSeries, expensesByCategory, frequentExpenses } from "@/lib/stats";
import { navigate } from "@/lib/router";
import { useActions } from "../app-actions";
import { BudgetMeter } from "../budget-meter";
import { CategoryBreakdown, SpendColumns } from "../charts";
import { CategoryIcon } from "../category";
import { MovementRow } from "../movement-row";
import { AlertsCallout } from "../alerts-toggle";
import { PageHeader } from "../shell";
import { Button } from "../ui/button";
import { EmptyState, Panel, PanelHeader } from "../ui/misc";

const todayFmt = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long" });

export function OverviewView({ wallet, threshold }: { wallet: WalletState; threshold: number }) {
  const t = totals(wallet);
  const today = todayFmt.format(new Date());
  const recent = useMemo(
    () => [...wallet.movements].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 6),
    [wallet.movements]
  );
  const cats = useMemo(() => expensesByCategory(wallet.movements), [wallet.movements]);
  const series = useMemo(() => expenseSeries(wallet.movements, "todo", new Date(), 14), [wallet.movements]);

  return (
    <>
      <PageHeader title="Resumen" description={today.charAt(0).toUpperCase() + today.slice(1)} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:gap-5">
        {/* Saldo: el número principal de la vista */}
        <Panel className="md:col-span-2 lg:col-span-12" aria-label="Saldo">
          <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:gap-0 lg:p-6">
            <div className="lg:flex-1 lg:pr-8">
              <p className="text-sm text-ink-2">Saldo disponible</p>
              <p data-testid="balance" className={`mt-1 text-[40px] font-semibold leading-none tracking-[-0.035em] md:text-[48px] ${t.balance < 0 ? "text-danger" : "text-ink"}`}>
                {money(t.balance)}
              </p>
              <p className="mt-2 text-[13px] text-ink-3">Presupuesto más ingresos, menos egresos</p>
            </div>
            <div className="grid grid-cols-2 border-t border-line pt-4 lg:w-[460px] lg:border-l lg:border-t-0 lg:pt-0">
              <Stat label="Ingresos" testId="total-income" value={`+${money(t.income)}`} icon={<ArrowUpRight />} tone="pos" />
              <Stat label="Egresos" testId="total-expenses" value={`−${money(t.expenses)}`} icon={<ArrowDownRight />} tone="ink" border />
            </div>
          </div>
        </Panel>

        <div className="empty:hidden md:col-span-2 lg:col-span-12">
          <AlertsCallout threshold={threshold} />
        </div>

        <BudgetMeter wallet={wallet} threshold={threshold} className="md:col-span-2 lg:col-span-8" />

        <QuickAdd wallet={wallet} className="md:col-span-1 lg:col-span-4" />

        <Panel className="hidden md:block md:col-span-2 md:max-lg:order-1 lg:col-span-8">
          <PanelHeader
            title="Actividad"
            description="Gasto diario de las últimas dos semanas"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate("estadisticas")}>
                Ver estadísticas
              </Button>
            }
          />
          <div className="px-5 pb-5 pt-5">
            <SpendColumns buckets={series.buckets} unit={series.unit} height={210} />
          </div>
        </Panel>

        <Panel className="md:col-span-1 lg:col-span-4">
          <PanelHeader title="Por categoría" description="Toca una categoría para ver sus movimientos" />
          <div className="px-3 pb-3 pt-2">
            {cats.length ? (
              <CategoryBreakdown rows={cats} limit={5} />
            ) : (
              <EmptyState compact icon={<Inbox />} title="Sin gastos todavía">
                Cuando registres gastos verás en qué se va tu dinero.
              </EmptyState>
            )}
          </div>
        </Panel>

        <Panel className="md:col-span-2 md:max-lg:order-2 lg:col-span-12">
          <PanelHeader
            title="Movimientos recientes"
            action={
              wallet.movements.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => navigate("movimientos")} data-testid="see-all">
                  Ver todos
                </Button>
              )
            }
          />
          <div className="px-3 pb-3 pt-2">
            {recent.length ? (
              <ul data-testid="movement-list" className="gap-x-6 lg:columns-2 [&>li]:break-inside-avoid">
                {recent.map((m) => (
                  <MovementRow key={m.id} m={m} showDate />
                ))}
              </ul>
            ) : (
              <FirstRunEmpty />
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

function Stat({
  label,
  value,
  icon,
  tone,
  testId,
  border = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone: "pos" | "ink";
  testId: string;
  border?: boolean;
}) {
  return (
    <div className={`min-w-0 ${border ? "border-l border-line pl-4 lg:pl-6" : "lg:pl-6"}`}>
      <p className="flex items-center gap-1.5 text-[13px] text-ink-2">
        <span aria-hidden className={`grid size-5 place-items-center rounded-md [&_svg]:size-3.5 ${tone === "pos" ? "bg-pos-soft text-pos" : "bg-surface-3 text-ink-2"}`}>
          {icon}
        </span>
        {label}
      </p>
      <p data-testid={testId} className="mt-1 truncate text-[21px] font-semibold tracking-[-0.025em] text-ink md:text-[24px]">
        {value}
      </p>
    </div>
  );
}

/** Accesos rápidos: categorías frecuentes y gastos que se repiten (un toque) */
function QuickAdd({ wallet, className = "" }: { wallet: WalletState; className?: string }) {
  const { openNew, repeat } = useActions();
  const frequent = useMemo(() => frequentExpenses(wallet.movements, 3), [wallet.movements]);
  const quickCats = CATEGORIES.gasto.slice(0, 4);
  return (
    <Panel className={className}>
      <PanelHeader title="Registro rápido" description="Elige una categoría o repite un gasto frecuente" />
      <div className="grid grid-cols-2 gap-2 px-5 pt-4" data-testid="quick-categories">
        {quickCats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => openNew({ type: "gasto", category: c })}
            className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line px-3 py-2 text-left text-[13px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink active:scale-[0.98]"
          >
            <CategoryIcon category={c} type="gasto" size="sm" />
            <span className="leading-tight">{c}</span>
          </button>
        ))}
      </div>
      <div className="px-5 pb-5 pt-4">
        {frequent.length > 0 ? (
          <ul className="space-y-1.5" aria-label="Repetir gasto frecuente">
            {frequent.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => repeat(m)}
                  data-testid="repeat-expense"
                  className="flex w-full items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2.5 text-left text-[13px] transition-colors hover:bg-surface-3 active:scale-[0.99]"
                >
                  <Repeat2 aria-hidden className="size-4 shrink-0 text-ink-3" />
                  <span className="min-w-0 flex-1 truncate text-ink">{m.concept}</span>
                  <span className="shrink-0 font-medium tabular-nums text-ink">{money(m.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] leading-relaxed text-ink-3">Tus gastos más repetidos aparecerán aquí para registrarlos con un toque.</p>
        )}
      </div>
    </Panel>
  );
}

function FirstRunEmpty() {
  const { openNew } = useActions();
  return (
    <EmptyState
      icon={<Inbox />}
      title="Aún no hay movimientos"
      action={
        <Button variant="primary" onClick={() => openNew()}>
          <Plus />
          Registrar el primero
        </Button>
      }
    >
      Registra tu primer gasto o ingreso. Todo se guarda en este dispositivo y funciona sin internet.
    </EmptyState>
  );
}
