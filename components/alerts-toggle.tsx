"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { useToast } from "./toaster";
import { Button } from "./ui/button";
import { notificationsSupported, sendTestNotification } from "@/lib/pwa";

export type Perm = NotificationPermission | "unsupported";

const permListeners = new Set<() => void>();
function subscribePerm(cb: () => void) {
  permListeners.add(cb);
  // Detecta cambios hechos desde los ajustes del navegador
  let status: PermissionStatus | null = null;
  let active = true;
  navigator.permissions
    ?.query({ name: "notifications" as PermissionName })
    .then((s) => {
      if (!active) return;
      status = s;
      s.addEventListener("change", cb);
    })
    .catch(() => {});
  return () => {
    active = false;
    permListeners.delete(cb);
    status?.removeEventListener("change", cb);
  };
}
const getPerm = (): Perm => (notificationsSupported() ? Notification.permission : "unsupported");

export function useNotifications(threshold: number) {
  const toast = useToast();
  const perm = useSyncExternalStore<Perm>(subscribePerm, getPerm, () => "default");
  const [asking, setAsking] = useState(false);

  async function activate() {
    if (!notificationsSupported()) {
      toast({ variant: "warning", title: "Este navegador no admite notificaciones del sistema" });
      return;
    }
    setAsking(true);
    try {
      // Petición asíncrona: la app sigue usable mientras la persona decide
      const result = await Notification.requestPermission();
      permListeners.forEach((l) => l());
      if (result === "granted") {
        toast({
          variant: "success",
          title: "Alertas activadas",
          description: `Te avisaremos al llegar al ${threshold} % de tu presupuesto.`,
        });
      } else if (result === "denied") {
        toast({
          variant: "warning",
          title: "Permiso denegado",
          description: "Seguirás viendo avisos dentro de la app. Puedes permitirlo en los ajustes del sitio.",
        });
      }
    } finally {
      setAsking(false);
    }
  }

  async function test() {
    const ok = await sendTestNotification();
    toast(
      ok
        ? { variant: "success", title: "Notificación de prueba enviada" }
        : { variant: "warning", title: "No se pudo enviar la prueba", description: "Revisa el permiso de notificaciones." }
    );
  }

  return { perm, asking, activate, test };
}

const COPY: Record<Perm, (t: number) => string> = {
  granted: (t) => `Recibirás una notificación del sistema al llegar al ${t} % y al agotar tu presupuesto.`,
  denied: () => "El navegador las bloqueó. Permítelas en los ajustes del sitio; mientras, verás avisos dentro de la app.",
  default: (t) => `Recibe una notificación del sistema cuando llegues al ${t} % de tu presupuesto, incluso sin conexión.`,
  unsupported: () => "Este navegador no admite notificaciones del sistema. Verás los avisos dentro de la app.",
};

/** Fila de ajustes con el estado y la acción del permiso */
export function AlertsToggle({ threshold }: { threshold: number }) {
  const { perm, asking, activate, test } = useNotifications(threshold);
  const Icon = perm === "granted" ? BellRing : perm === "denied" ? BellOff : Bell;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <span
        aria-hidden
        className={`grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-[18px] ${
          perm === "granted" ? "bg-accent-soft text-accent-text" : perm === "denied" ? "bg-warn-soft text-warn" : "bg-surface-3 text-ink-2"
        }`}
      >
        <Icon />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">
          {perm === "granted" ? "Alertas activadas" : perm === "denied" ? "Alertas bloqueadas" : "Alertas de presupuesto"}
        </p>
        <p data-testid="alerts-status" className="mt-0.5 text-[13px] leading-relaxed text-ink-3">
          {COPY[perm](threshold)}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {perm === "granted" ? (
          <Button size="sm" onClick={test} data-testid="alerts-test">
            Enviar prueba
          </Button>
        ) : perm === "default" ? (
          <Button variant="primary" size="sm" onClick={activate} disabled={asking} data-testid="alerts-button">
            {asking ? "Esperando respuesta…" : "Activar alertas"}
          </Button>
        ) : perm === "denied" ? (
          <Button size="sm" disabled data-testid="alerts-button">
            Bloqueadas
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Aviso compacto para el Resumen; solo aparece mientras el permiso esté pendiente */
export function AlertsCallout({ threshold }: { threshold: number }) {
  const { perm, asking, activate } = useNotifications(threshold);
  if (perm !== "default") return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
      <Bell aria-hidden className="size-[18px] shrink-0 text-accent-text" />
      <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink-2">
        <span className="font-medium text-ink">Activa las alertas</span> para recibir un aviso al llegar al {threshold} % de tu presupuesto.
      </p>
      <Button variant="primary" size="sm" onClick={activate} disabled={asking} data-testid="alerts-callout-button">
        {asking ? "Esperando…" : "Activar"}
      </Button>
    </div>
  );
}
