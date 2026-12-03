"use client";

import { createPersistedStore } from "./persisted";

export type ThemePref = "system" | "light" | "dark";

export type Prefs = {
  theme: ThemePref;
  /** Porcentaje del presupuesto al que se dispara la alerta */
  threshold: number;
};

export const THRESHOLDS = [70, 80, 90] as const;
export const PREFS_KEY = "finis:prefs:v1";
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
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(pref: ThemePref) {
  const resolved = resolveTheme(pref);
  document.documentElement.dataset.theme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#111413" : "#f3f5f3");
}

/** Script que corre antes de pintar para evitar el parpadeo de tema */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('${PREFS_KEY}')||'{}').theme;var d=p==='dark'||((!p||p==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}})()`;
