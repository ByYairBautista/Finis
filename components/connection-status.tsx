"use client";

import { useSyncExternalStore } from "react";
import { useOffline } from "next/offline";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useIsOffline() {
  const frameworkOffline = useOffline();
  const browserOffline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
  return frameworkOffline || browserOffline;
}

/** Indicador En línea / Modo offline. `compact` muestra solo el punto con etiqueta accesible. */
export function ConnectionStatus({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const offline = useIsOffline();
  const label = offline ? "Modo offline" : "En línea";
  return (
    <span
      role="status"
      data-testid="connection-status"
      aria-label={compact ? label : undefined}
      title={offline ? "Sin conexión: todo se guarda en este dispositivo" : "Conectado"}
      className={`inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-medium ${
        compact ? "" : `rounded-full border px-2.5 py-1 ${offline ? "border-warn/30 bg-warn-soft text-warn" : "border-line bg-surface text-ink-2"}`
      } ${className}`}
    >
      <span className="relative flex size-2">
        {!offline && <span className="absolute inline-flex size-full animate-ping rounded-full bg-pos opacity-40 [animation-duration:2.4s]" />}
        <span className={`relative inline-flex size-2 rounded-full ${offline ? "bg-warn-mark" : "bg-pos"}`} />
      </span>
      {compact ? <span className="sr-only">{label}</span> : label}
    </span>
  );
}
