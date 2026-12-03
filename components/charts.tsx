"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { money, moneyShort } from "@/lib/store";
import type { Bucket } from "@/lib/stats";
import { navigate } from "@/lib/router";
import { CategoryIcon, categoryColor } from "./category";

/** Redondea el máximo del eje a un número limpio */
function niceMax(v: number) {
  if (v <= 0) return 100;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

/**
 * Columnas de gasto por día/semana. Un solo color (magnitud); el periodo actual
 * en el acento y el resto en un tono atenuado. Tooltip al pasar el cursor o enfocar.
 */
export function SpendColumns({ buckets, unit, height = 180 }: { buckets: Bucket[]; unit: "día" | "semana"; height?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const max = useMemo(() => niceMax(Math.max(...buckets.map((b) => b.total), 0)), [buckets]);
  const ticks = [max, max / 2, 0];
  const labelEvery = Math.ceil(buckets.length / 7);
  const hasData = buckets.some((b) => b.total > 0);

  return (
    <div className="relative">
      <div className="flex gap-2">
        {/* Eje Y */}
        <div className="relative w-11 shrink-0 text-right text-[11px] tabular-nums text-ink-3" style={{ height }}>
          {ticks.map((t, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}>
              {moneyShort(t)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          {/* Líneas guía */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height }}>
            {ticks.map((_, i) => (
              <div key={i} className="absolute inset-x-0 border-t border-line" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
            ))}
          </div>
          <div className="relative flex items-end gap-[2px]" style={{ height }} onMouseLeave={() => setActive(null)}>
            {buckets.map((b, i) => {
              const h = b.total > 0 ? Math.max((b.total / max) * height, 3) : 0;
              return (
                <div
                  key={b.key}
                  className="group relative flex h-full flex-1 cursor-default items-end justify-center outline-none"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  tabIndex={b.total > 0 ? 0 : -1}
                  aria-label={`${b.longLabel}: ${money(b.total)}`}
                >
                  {active === i && <div aria-hidden className="absolute inset-y-0 inset-x-0 rounded-md bg-surface-3/70" />}
                  <div
                    className="relative w-full max-w-6 rounded-t-[4px] transition-[height,opacity] duration-500 ease-out"
                    style={{
                      height: h,
                      backgroundColor: "var(--accent)",
                      opacity: b.isCurrent || active === i ? 1 : 0.5,
                    }}
                  />
                </div>
              );
            })}
          </div>
          {/* Eje X */}
          <div className="mt-2 flex gap-[2px] text-[11px] text-ink-3">
            {buckets.map((b, i) => (
              <span key={b.key} className={`flex-1 overflow-visible whitespace-nowrap text-center ${b.isCurrent ? "font-medium text-ink-2" : ""}`}>
                {(i % labelEvery === 0 && buckets.length - 1 - i >= labelEvery / 2) || b.isCurrent ? b.label : ""}
              </span>
            ))}
          </div>
          {active !== null && buckets[active] && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-pop"
              style={{
                left: `${((active + 0.5) / buckets.length) * 100}%`,
                top: Math.max(height - (buckets[active].total / max) * height - 64, -8),
              }}
            >
              <p className="text-ink-3 first-letter:uppercase">{buckets[active].longLabel}</p>
              <p className="font-semibold tabular-nums text-ink">{money(buckets[active].total)}</p>
            </div>
          )}
        </div>
      </div>
      {!hasData && (
        <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-ink-3">Sin gastos en este periodo</p>
      )}
      {/* Vista de tabla para lectores de pantalla */}
      <table className="sr-only">
        <caption>Gasto por {unit}</caption>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.longLabel}</th>
              <td>{money(b.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type CatRow = { category: string; total: number; count: number; share: number };

/** Barras horizontales por categoría; cada fila lleva a Movimientos filtrados */
export function CategoryBreakdown({ rows, limit, showCount = false }: { rows: CatRow[]; limit?: number; showCount?: boolean }) {
  const list = limit ? rows.slice(0, limit) : rows;
  const max = Math.max(...list.map((r) => r.total), 1);
  return (
    <ul className="space-y-1" data-testid="category-breakdown">
      {list.map((r) => (
        <li key={r.category}>
          <button
            type="button"
            onClick={() => navigate("movimientos", { cat: r.category, type: "gasto" })}
            className="group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2"
            aria-label={`${r.category}: ${money(r.total)}, ${Math.round(r.share * 100)} % del gasto. Ver movimientos`}
          >
            <CategoryIcon category={r.category} type="gasto" size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="truncate font-medium text-ink">
                  {r.category}
                  {showCount && <span className="ml-1.5 font-normal text-ink-3">{r.count === 1 ? "1 movimiento" : `${r.count} movimientos`}</span>}
                </span>
                <span className="shrink-0 tabular-nums text-ink">{money(r.total)}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{ width: `${(r.total / max) * 100}%`, backgroundColor: categoryColor(r.category) }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right text-[12px] tabular-nums text-ink-3">{Math.round(r.share * 100)} %</span>
              </div>
            </div>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
        </li>
      ))}
    </ul>
  );
}
