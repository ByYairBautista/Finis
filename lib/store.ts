"use client";

import { createPersistedStore } from "./persisted";

export type MovementType = "ingreso" | "gasto";

export type Movement = {
  id: string;
  concept: string;
  amount: number;
  type: MovementType;
  category: string;
  createdAt: string; // ISO
};

/** 0 = en rango, 1 = umbral de alerta alcanzado, 2 = presupuesto agotado */
export type AlertLevel = 0 | 1 | 2;

export type WalletState = {
  budget: number;
  movements: Movement[];
  /** Último nivel ya notificado, para no repetir la notificación */
  alertLevel: AlertLevel;
};

export const CATEGORIES: Record<MovementType, string[]> = {
  gasto: ["Transporte", "Alimentos", "Copias", "Materiales escolares", "Entretenimiento", "Otros"],
  ingreso: ["Mesada", "Beca", "Trabajo", "Regalo", "Otros"],
};

export const DEFAULT_BUDGET = 2000;
export const MAX_AMOUNT = 10_000_000;
export const MAX_BUDGET = 100_000_000;
export const MAX_MOVEMENTS = 20_000;
const DEFAULT_STATE: WalletState = { budget: DEFAULT_BUDGET, movements: [], alertLevel: 0 };

export function isMovement(m: unknown): m is Movement {
  if (!m || typeof m !== "object") return false;
  const x = m as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    x.id.length > 0 &&
    x.id.length <= 100 &&
    typeof x.concept === "string" &&
    x.concept.trim().length > 0 &&
    x.concept.length <= 160 &&
    typeof x.amount === "number" &&
    Number.isFinite(x.amount) &&
    x.amount > 0 &&
    x.amount <= MAX_AMOUNT &&
    (x.type === "ingreso" || x.type === "gasto") &&
    typeof x.category === "string" &&
    x.category.length > 0 &&
    x.category.length <= 80 &&
    typeof x.createdAt === "string" &&
    !Number.isNaN(Date.parse(x.createdAt))
  );
}

export function parseWallet(raw: unknown): WalletState {
  const p = (raw ?? {}) as Omit<Partial<WalletState>, "alertLevel"> & { alertLevel?: number };
  // Migración: versiones anteriores guardaban el nivel como 80 / 100
  const a = p.alertLevel;
  const lvl: AlertLevel = a === 100 || a === 2 ? 2 : a === 80 || a === 1 ? 1 : 0;
  const source = Array.isArray(p.movements) ? (p.movements as unknown[]) : [];
  const movements: Movement[] = [];
  const ids = new Set<string>();
  for (const item of source) {
    if (!isMovement(item) || ids.has(item.id)) continue;
    ids.add(item.id);
    movements.push(item);
    if (movements.length >= MAX_MOVEMENTS) break;
  }
  return {
    budget:
      typeof p.budget === "number" && Number.isFinite(p.budget) && p.budget > 0 && p.budget <= MAX_BUDGET
        ? p.budget
        : DEFAULT_BUDGET,
    movements,
    alertLevel: lvl,
  };
}

const store = createPersistedStore<WalletState>("finis:wallet:v1", DEFAULT_STATE, parseWallet);

export const useWallet = store.useValue;
export const getWallet = store.get;
export const setWallet = store.set;

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function totals(state: WalletState) {
  let income = 0;
  let expenses = 0;
  for (const m of state.movements) {
    if (m.type === "ingreso") income += m.amount;
    else expenses += m.amount;
  }
  const percent = state.budget > 0 ? (expenses / state.budget) * 100 : 0;
  return {
    income,
    expenses,
    // El presupuesto es el dinero asignado; los ingresos lo amplían
    balance: state.budget + income - expenses,
    remaining: state.budget - expenses,
    percent,
  };
}

/** Nivel de alerta para un porcentaje consumido y un umbral configurable (80 % por defecto) */
export function levelFor(percent: number, threshold = 80): AlertLevel {
  if (percent >= 100) return 2;
  if (percent >= threshold) return 1;
  return 0;
}

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const mxnShort = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  notation: "compact",
  maximumFractionDigits: 1,
});
export const money = (n: number) => mxn.format(n);
export const moneyShort = (n: number) => (Math.abs(n) >= 10000 ? mxnShort.format(n) : mxn.format(Math.round(n)).replace(/\.00$/, ""));
