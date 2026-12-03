"use client";

export type BudgetAlertPayload = {
  level: 1 | 2;
  percent: number;
  spent: string;
  budget: string;
  remaining: string;
};

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    // Asegura en caché todos los JS/CSS que ya cargó esta página
    const ready = await navigator.serviceWorker.ready;
    const urls = performance
      .getEntriesByType("resource")
      .map((e) => new URL(e.name).pathname)
      .filter((p) => p.startsWith("/_next/static/"));
    ready.active?.postMessage({ type: "CACHE_URLS", urls });
    return reg;
  } catch (err) {
    console.error("No se pudo registrar el service worker", err);
    return null;
  }
}

async function getActiveWorker(): Promise<ServiceWorker | null> {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((r) => setTimeout(() => r(null), 1500)),
  ]);
  return reg?.active ?? null;
}

export function notificationsSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

/** ¿La página ya está controlada por el SW (lista para abrir sin conexión)? */
export function isOfflineReady() {
  return typeof navigator !== "undefined" && "serviceWorker" in navigator && !!navigator.serviceWorker.controller;
}

/**
 * Pide al Service Worker que muestre la notificación nativa del sistema.
 * Respaldo: Notification API directa (escritorio sin SW activo).
 */
export async function sendBudgetAlert(payload: BudgetAlertPayload): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  const worker = await getActiveWorker();
  if (worker) {
    worker.postMessage({ type: "BUDGET_ALERT", ...payload });
    return true;
  }
  try {
    new Notification(payload.level === 2 ? "Presupuesto agotado" : "Tu presupuesto está por agotarse", {
      body: `Llevas ${payload.spent} de ${payload.budget} (${Math.round(payload.percent)} %).`,
      icon: "/icons/icon-192.png",
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestNotification(): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  const worker = await getActiveWorker();
  if (worker) {
    worker.postMessage({ type: "TEST_NOTIFICATION" });
    return true;
  }
  try {
    new Notification("Finis", { body: "Las alertas de presupuesto están funcionando.", icon: "/icons/icon-192.png" });
    return true;
  } catch {
    return false;
  }
}
