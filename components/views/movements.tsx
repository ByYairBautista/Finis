"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, FileSpreadsheet, Inbox, Pencil, Plus, Search, SearchX, SlidersHorizontal, Trash2, X } from "lucide-react";
import { CATEGORIES, money, type Movement, type WalletState } from "@/lib/store";
import {
  applyFilters,
  dayGroupLabel,
  dayKey,
  DEFAULT_FILTERS,
  PERIOD_LABEL,
  SORT_LABEL,
  sumBy,
  type MovementFilters,
  type Period,
  type SortKey,
} from "@/lib/stats";
import { getViewQuery } from "@/lib/router";
import { exportCsv } from "@/lib/export";
import { useActions } from "../app-actions";
import { CategoryIcon } from "../category";
import { Amount, MovementRow } from "../movement-row";
import { useToast } from "../toaster";
import { PageHeader } from "../shell";
import { Button } from "../ui/button";
import { Select } from "../ui/field";
import { Segmented } from "../ui/segmented";
import { EmptyState, Kbd, Panel } from "../ui/misc";

const PAGE = 40;
const ALL_CATEGORIES = [...new Set([...CATEGORIES.gasto, ...CATEGORIES.ingreso])];
const dateFmt = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit" });

function initialFilters(): MovementFilters {
  const q = getViewQuery();
  const type = q.get("type");
  return {
    ...DEFAULT_FILTERS,
    category: q.get("cat") ?? "",
    type: type === "gasto" || type === "ingreso" ? type : "todos",
  };
}

export function MovementsView({ wallet }: { wallet: WalletState }) {
  const { openNew } = useActions();
  const toast = useToast();
  const [filters, setFilters] = useState<MovementFilters>(initialFilters);
  const [showFilters, setShowFilters] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => applyFilters(wallet.movements, filters), [wallet.movements, filters]);
  const [limit, setLimit] = useState(PAGE);
  const [prevFilters, setPrevFilters] = useState(filters);
  if (prevFilters !== filters) {
    setPrevFilters(filters);
    setLimit(PAGE);
  }
  const shown = results.slice(0, limit);
  const sums = sumBy(results);
  const set = <K extends keyof MovementFilters>(k: K, v: MovementFilters[K]) => setFilters((f) => ({ ...f, [k]: v }));
  const activeCount =
    (filters.type !== "todos" ? 1 : 0) + (filters.category ? 1 : 0) + (filters.period !== "todo" ? 1 : 0) + (filters.sort !== "recientes" ? 1 : 0);
  const filtered = activeCount > 0 || filters.query.trim() !== "";

  // "/" enfoca la búsqueda
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function exportResults() {
    if (!results.length) return toast({ variant: "info", title: "No hay movimientos para exportar" });
    exportCsv(results);
    toast({ variant: "success", title: "CSV descargado", description: results.length === 1 ? "1 movimiento exportado." : `${results.length} movimientos exportados.` });
  }

  const categoryOptions = filters.type === "todos" ? ALL_CATEGORIES : CATEGORIES[filters.type];

  return (
    <>
      <PageHeader
        title="Movimientos"
        description={
          wallet.movements.length === 1 ? "1 movimiento registrado" : `${wallet.movements.length} movimientos registrados`
        }
        actions={
          <>
            <Button onClick={exportResults} data-testid="export-csv" className="max-sm:flex-1">
              <FileSpreadsheet />
              Exportar CSV
            </Button>
            <span className="hidden sm:contents">
              <Button variant="primary" onClick={() => openNew()}>
                <Plus />
                Nuevo movimiento
              </Button>
            </span>
          </>
        }
      />

      {/* Barra de búsqueda y filtros */}
      <div className="mb-4 space-y-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input
              ref={searchRef}
              type="search"
              data-testid="search"
              aria-label="Buscar movimientos"
              placeholder="Buscar (ej. camión o >100)"
              value={filters.query}
              onChange={(e) => set("query", e.target.value)}
              className="h-10 w-full rounded-[10px] border border-line bg-surface pl-9 pr-10 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-3 hover:border-line-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--focus)] [&::-webkit-search-cancel-button]:hidden"
            />
            {filters.query ? (
              <button
                type="button"
                aria-label="Borrar búsqueda"
                onClick={() => set("query", "")}
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-surface-3 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            ) : (
              <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 text-ink-3 lg:block">
                <Kbd>/</Kbd>
              </span>
            )}
          </div>
          <Button
            className="md:hidden"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            aria-controls="filters"
            data-testid="toggle-filters"
          >
            <SlidersHorizontal />
            Filtros
            {activeCount > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-ink">{activeCount}</span>
            )}
          </Button>
        </div>

        <div id="filters" className={`${showFilters ? "grid" : "hidden"} grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center`}>
          <Segmented
            label="Tipo"
            value={filters.type}
            className="col-span-2 md:col-span-1 md:w-auto"
            full
            onChange={(v) => setFilters((f) => ({ ...f, type: v, category: v !== "todos" && f.category && !CATEGORIES[v].includes(f.category) ? "" : f.category }))}
            options={[
              { value: "todos", label: "Todos" },
              { value: "gasto", label: "Gastos" },
              { value: "ingreso", label: "Ingresos" },
            ]}
          />
          <Select aria-label="Categoría" data-testid="filter-category" value={filters.category} onChange={(e) => set("category", e.target.value)} className="md:w-48">
            <option value="">Todas las categorías</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select aria-label="Periodo" data-testid="filter-period" value={filters.period} onChange={(e) => set("period", e.target.value as Period)} className="md:w-36">
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
              <option key={p} value={p}>
                {p === "todo" ? "Todo el tiempo" : PERIOD_LABEL[p]}
              </option>
            ))}
          </Select>
          <Select aria-label="Ordenar" value={filters.sort} onChange={(e) => set("sort", e.target.value as SortKey)} className="col-span-2 md:col-span-1 md:w-40">
            {(Object.keys(SORT_LABEL) as SortKey[]).map((s) => (
              <option key={s} value={s}>
                {SORT_LABEL[s]}
              </option>
            ))}
          </Select>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={() => setFilters(DEFAULT_FILTERS)} className="col-span-2 md:col-span-1" data-testid="clear-filters">
              <X />
              Limpiar filtros
            </Button>
          )}
        </div>

        {wallet.movements.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-3" data-testid="results-summary" aria-live="polite">
            <span className="font-medium text-ink-2">{results.length === 1 ? "1 resultado" : `${results.length} resultados`}</span>
            <span>
              Gastos <span className="tabular-nums text-ink">−{money(sums.expenses)}</span>
            </span>
            <span>
              Ingresos <span className="tabular-nums text-pos">+{money(sums.income)}</span>
            </span>
          </p>
        )}
      </div>

      <Panel className="overflow-clip">
        {wallet.movements.length === 0 ? (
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
            Cada gasto e ingreso que registres aparecerá aquí, con búsqueda y filtros.
          </EmptyState>
        ) : results.length === 0 ? (
          <EmptyState
            icon={<SearchX />}
            title="Sin resultados"
            action={
              <Button onClick={() => setFilters(DEFAULT_FILTERS)}>
                <X />
                Limpiar filtros
              </Button>
            }
          >
            Ningún movimiento coincide con la búsqueda o los filtros. Prueba con otra palabra o un periodo más amplio.
          </EmptyState>
        ) : (
          <>
            <MovementsTable rows={shown} />
            <GroupedList rows={shown} groupByDay={filters.sort === "recientes" || filters.sort === "antiguos"} />
            {results.length > shown.length && (
              <div className="flex flex-col items-center gap-1 border-t border-line p-4">
                <Button onClick={() => setLimit((l) => l + PAGE)} data-testid="load-more">
                  Mostrar {Math.min(PAGE, results.length - shown.length)} más
                </Button>
                <p className="text-[12px] text-ink-3">
                  Mostrando {shown.length} de {results.length}
                </p>
              </div>
            )}
          </>
        )}
      </Panel>
    </>
  );
}

/** Escritorio: tabla densa con acciones por fila */
function MovementsTable({ rows }: { rows: Movement[] }) {
  const { openEdit, repeat, remove, lastAddedId } = useActions();
  return (
    <table className="hidden w-full table-fixed text-sm lg:table" data-testid="movement-table">
      <caption className="sr-only">Movimientos</caption>
      <colgroup>
        <col />
        <col className="w-[210px] xl:w-[240px]" />
        <col className="w-[190px]" />
        <col className="w-[130px]" />
        <col className="w-[124px]" />
      </colgroup>
      <thead>
        <tr className="border-b border-line bg-surface-2 text-left text-[12px] font-medium text-ink-3">
          <th scope="col" className="py-2.5 pl-5 pr-3 font-medium">Concepto</th>
          <th scope="col" className="px-3 py-2.5 font-medium">Categoría</th>
          <th scope="col" className="px-3 py-2.5 font-medium">Fecha</th>
          <th scope="col" className="px-3 py-2.5 text-right font-medium">Monto</th>
          <th scope="col" className="w-[124px] py-2.5 pl-3 pr-5">
            <span className="sr-only">Acciones</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((m) => {
          const d = new Date(m.createdAt);
          return (
            <tr
              key={m.id}
              onClick={() => openEdit(m)}
              className={`group cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-surface-2 ${lastAddedId === m.id ? "row-flash" : ""}`}
            >
              <td className="py-2.5 pl-5 pr-3">
                <div className="flex items-center gap-3">
                  <CategoryIcon category={m.category} type={m.type} size="sm" />
                  <span className="min-w-0 truncate font-medium text-ink" title={m.concept}>{m.concept}</span>
                </div>
              </td>
              <td className="truncate whitespace-nowrap px-3 py-2.5 text-ink-2">
                {m.category}
                {m.type === "ingreso" && <span className="ml-2 rounded-full bg-pos-soft px-2 py-0.5 text-[11px] font-medium text-pos">Ingreso</span>}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-ink-2">
                {dateFmt.format(d)}
                <span className="ml-2 text-ink-3">{timeFmt.format(d)}</span>
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium">
                <Amount m={m} />
              </td>
              <td className="py-1.5 pl-3 pr-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                  <RowAction label={`Editar ${m.concept}`} onClick={() => openEdit(m)}>
                    <Pencil />
                  </RowAction>
                  <RowAction label={`Duplicar ${m.concept}`} onClick={() => repeat(m)}>
                    <Copy />
                  </RowAction>
                  <RowAction label={`Eliminar ${m.concept}`} danger onClick={() => remove(m)}>
                    <Trash2 />
                  </RowAction>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function RowAction({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label.split(" ")[0]}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-lg text-ink-3 transition-colors [&_svg]:size-4 ${
        danger ? "hover:bg-danger-soft hover:text-danger" : "hover:bg-surface-3 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** Móvil y tablet: lista agrupada por día con subtotal */
function GroupedList({ rows, groupByDay }: { rows: Movement[]; groupByDay: boolean }) {
  const groups = useMemo(() => {
    if (!groupByDay) return [{ key: "all", label: "", rows, spent: 0 }];
    const out: { key: string; label: string; rows: Movement[]; spent: number }[] = [];
    for (const m of rows) {
      const k = dayKey(new Date(m.createdAt));
      let g = out[out.length - 1];
      if (!g || g.key !== k) {
        g = { key: k, label: dayGroupLabel(m.createdAt), rows: [], spent: 0 };
        out.push(g);
      }
      g.rows.push(m);
      if (m.type === "gasto") g.spent += m.amount;
    }
    return out;
  }, [rows, groupByDay]);

  return (
    <div className="lg:hidden" data-testid="movement-groups">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label || "Movimientos"}>
          {g.label && (
            <header className="sticky top-14 z-10 flex items-center justify-between border-b border-line bg-surface-2/95 px-4 py-2 text-[12px] font-medium text-ink-3 backdrop-blur md:top-0">
              <span>{g.label}</span>
              {g.spent > 0 && <span className="tabular-nums">−{money(g.spent)}</span>}
            </header>
          )}
          <ul className="px-2 py-1">
            {g.rows.map((m) => (
              <MovementRow key={m.id} m={m} showDate={!groupByDay} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
