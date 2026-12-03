"use client";

import { useSyncExternalStore } from "react";
import { createPersistedStore } from "./persisted";
import { PREFS_KEY } from "./theme";

export type ThemePref = "system" | "light" | "dark";

export type Prefs = {
  theme: ThemePref;
  /** Porcentaje del presupuesto al que se dispara la alerta */
  threshold: number;
};

export const THRESHOLDS = [70, 80, 90] as const;
const DEFAULT_PREFS: Prefs = { theme: "system", threshold: 80 };

const store = createPersistedStore<Prefs>(PREFS_KEY, DEFAULT_PREFS, (raw) => {
  const p = (raw ?? {}) as Partial<Prefs>;
  return {
    theme: p.theme === "light" || p.theme === "dark" ? p.theme : "system",
    threshold:
      typeof p.threshold === "number" && p.threshold >= 50 && p.threshold < 100 ? p.threshold : 80,
  };
});

export const usePrefs = store.useValue;
export const getPrefs = store.get;

export function setPrefs(patch: Partial<Prefs>) {
  const next = store.set((p) => ({ ...p, ...patch }));
  if (patch.theme) applyTheme(next.theme);
  return next;
}

export function resolveTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(pref: ThemePref) {
  const resolved = resolveTheme(pref);
  document.documentElement.dataset.theme = resolved;
  const color = resolved === "dark" ? "#111413" : "#f3f5f3";
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", color));
}

function subscribeSystemTheme(cb: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function useSystemDark(): boolean {
  return useSyncExternalStore(
    subscribeSystemTheme,
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => false
  );
}
