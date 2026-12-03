import type { Movement, MovementType } from "./store";

export type Period = "hoy" | "7d" | "30d" | "mes" | "todo";

export const PERIOD_LABEL: Record<Period, string> = {
  hoy: "Hoy",
  "7d": "7 días",
  "30d": "30 días",
  mes: "Este mes",
  todo: "Todo",
};

const DAY = 86_400_000;

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Fecha de inicio (incluida) del periodo, o null para "todo" */
export function periodStart(period: Period, now = new Date()): Date | null {
  const today = startOfDay(now);
  switch (period) {
    case "hoy":
      return today;
    case "7d":
      return new Date(today.getTime() - 6 * DAY);
    case "30d":
      return new Date(today.getTime() - 29 * DAY);
    case "mes":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    default:
      return null;
  }
}

export function inPeriod(m: Movement, period: Period, now = new Date()) {
  const start = periodStart(period, now);
  return !start || new Date(m.createdAt) >= start;
}

/** Quita acentos y pasa a minúsculas para comparar */
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * Búsqueda inteligente:
 * - texto libre sobre concepto y categoría, sin importar acentos ("camion" encuentra "camión")
 * - operadores de monto: ">100", "<50", ">=200", "=15"
 * - varias palabras se combinan (todas deben coincidir)
 */
export function matchesQuery(m: Movement, query: string) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = normalize(`${m.concept} ${m.category} ${m.type}`);
  return tokens.every((t) => {
    const op = t.match(/^(>=|<=|>|<|=)\$?(\d+(?:[.,]\d+)?)$/);
    if (op) {
      const n = Number(op[2].replace(",", "."));
      switch (op[1]) {
        case ">":
          return m.amount > n;
        case "<":
          return m.amount < n;
        case ">=":
          return m.amount >= n;
        case "<=":
          return m.amount <= n;
        default:
          return Math.abs(m.amount - n) < 0.005;
      }
    }
    return hay.includes(t);
  });
}

export type SortKey = "recientes" | "antiguos" | "mayor" | "menor";
export const SORT_LABEL: Record<SortKey, string> = {
  recientes: "Más recientes",
  antiguos: "Más antiguos",
  mayor: "Mayor monto",
  menor: "Menor monto",
};

export type MovementFilters = {
  query: string;
  type: "todos" | MovementType;
  category: string; // "" = todas
  period: Period;
  sort: SortKey;
};

export const DEFAULT_FILTERS: MovementFilters = {
  query: "",
  type: "todos",
  category: "",
  period: "todo",
  sort: "recientes",
};

export function applyFilters(list: Movement[], f: MovementFilters, now = new Date()) {
  const out = list.filter(
    (m) =>
      (f.type === "todos" || m.type === f.type) &&
      (!f.category || m.category === f.category) &&
      inPeriod(m, f.period, now) &&
      matchesQuery(m, f.query)
  );
  const cmp: Record<SortKey, (a: Movement, b: Movement) => number> = {
    recientes: (a, b) => b.createdAt.localeCompare(a.createdAt),
    antiguos: (a, b) => a.createdAt.localeCompare(b.createdAt),
    mayor: (a, b) => b.amount - a.amount,
    menor: (a, b) => a.amount - b.amount,
  };
  return out.sort(cmp[f.sort]);
}

export function sumBy(list: Movement[]) {
  let income = 0;
  let expenses = 0;
  for (const m of list) {
    if (m.type === "ingreso") income += m.amount;
    else expenses += m.amount;
  }
  return { income, expenses };
}

/** Gasto por categoría, ordenado de mayor a menor */
export function expensesByCategory(list: Movement[]) {
  const map = new Map<string, { total: number; count: number }>();
  for (const m of list) {
    if (m.type !== "gasto") continue;
    const e = map.get(m.category) ?? { total: 0, count: 0 };
    e.total += m.amount;
    e.count += 1;
    map.set(m.category, e);
  }
  const total = [...map.values()].reduce((s, e) => s + e.total, 0);
  return [...map.entries()]
    .map(([category, e]) => ({ category, ...e, share: total ? e.total / total : 0 }))
    .sort((a, b) => b.total - a.total);
}

export type Bucket = { key: string; start: Date; label: string; longLabel: string; total: number; isCurrent: boolean };

const fmtDayShort = new Intl.DateTimeFormat("es-MX", { day: "numeric" });
const fmtDayLong = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long" });
const fmtWeek = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" });

/**
 * Serie de gasto por día (o por semana si el rango supera 45 días).
 * `days` fija un rango fijo hacia atrás desde hoy.
 */
export function expenseSeries(list: Movement[], period: Period, now = new Date(), days?: number): { buckets: Bucket[]; unit: "día" | "semana" } {
  const today = startOfDay(now);
  let start = days ? new Date(today.getTime() - (days - 1) * DAY) : periodStart(period, now);
  if (!start) {
    const first = list.reduce<Date | null>((min, m) => {
      const d = startOfDay(new Date(m.createdAt));
      return !min || d < min ? d : min;
    }, null);
    start = first && first < today ? first : new Date(today.getTime() - 13 * DAY);
  }
  const span = Math.round((today.getTime() - start.getTime()) / DAY) + 1;
  const weekly = span > 45;
  const buckets: Bucket[] = [];
  const index = new Map<string, Bucket>();

  if (weekly) {
    // Semanas que empiezan en lunes
    const s = new Date(start);
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
    for (let d = s; d <= today; d = new Date(d.getTime() + 7 * DAY)) {
      const b: Bucket = {
        key: dayKey(d),
        start: d,
        label: fmtWeek.format(d),
        longLabel: `Semana del ${fmtWeek.format(d)}`,
        total: 0,
        isCurrent: today.getTime() - d.getTime() < 7 * DAY,
      };
      buckets.push(b);
      index.set(b.key, b);
    }
  } else {
    for (let i = 0; i < span; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const b: Bucket = {
        key: dayKey(d),
        start: d,
        label: fmtDayShort.format(d),
        longLabel: fmtDayLong.format(d),
        total: 0,
        isCurrent: i === span - 1,
      };
      buckets.push(b);
      index.set(b.key, b);
    }
  }

  for (const m of list) {
    if (m.type !== "gasto") continue;
    const d = startOfDay(new Date(m.createdAt));
    if (d < start) continue;
    let key = dayKey(d);
    if (weekly) {
      const w = new Date(d);
      w.setDate(w.getDate() - ((w.getDay() + 6) % 7));
      key = dayKey(w);
    }
    const b = index.get(key);
    if (b) b.total += m.amount;
  }
  return { buckets, unit: weekly ? "semana" : "día" };
}

/** Gastos que se repiten (mismo concepto y monto) para registrarlos con un toque */
export function frequentExpenses(list: Movement[], limit = 3) {
  const map = new Map<string, { m: Movement; count: number; last: string }>();
  for (const m of list) {
    if (m.type !== "gasto") continue;
    const key = `${normalize(m.concept)}|${m.amount}|${m.category}`;
    const e = map.get(key);
    if (e) {
      e.count++;
      if (m.createdAt > e.last) e.last = m.createdAt;
    } else map.set(key, { m, count: 1, last: m.createdAt });
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map((e) => e.m);
}

/** Nombre de grupo para listas por día: Hoy, Ayer o la fecha */
export function dayGroupLabel(iso: string, now = new Date()) {
  const d = startOfDay(new Date(iso));
  const diff = Math.round((startOfDay(now).getTime() - d.getTime()) / DAY);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Ayer";
  const s = fmtDayLong.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
