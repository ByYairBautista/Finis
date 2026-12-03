"use client";

import { useSyncExternalStore } from "react";

/**
 * Navegación por hash (#/movimientos). La app es una sola ruta, así que todas
 * las vistas quedan disponibles sin conexión con la página ya cacheada.
 */
export type View = "resumen" | "movimientos" | "estadisticas" | "ajustes";
export const VIEWS: View[] = ["resumen", "movimientos", "estadisticas", "ajustes"];

function parse(): View {
  const v = window.location.hash.replace(/^#\/?/, "").split("?")[0] as View;
  return VIEWS.includes(v) ? v : "resumen";
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useView(): View {
  return useSyncExternalStore(subscribe, parse, () => "resumen");
}

export function navigate(view: View, query?: Record<string, string>) {
  const qs = query ? new URLSearchParams(query).toString() : "";
  const hash = (view === "resumen" ? "#/" : `#/${view}`) + (qs ? `?${qs}` : "");
  if (window.location.hash !== hash) window.location.hash = hash;
  window.scrollTo({ top: 0 });
}

/** Parámetros de la vista actual (#/movimientos?cat=Transporte) */
export function getViewQuery(): URLSearchParams {
  const q = window.location.hash.split("?")[1] ?? "";
  return new URLSearchParams(q);
}
