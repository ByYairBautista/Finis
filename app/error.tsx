"use client";

import { useEffect } from "react";
import { CircleAlert, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-10 text-ink">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-pop">
        <span aria-hidden className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
          <CircleAlert className="size-6" />
        </span>
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Algo salió mal</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          Tus datos siguen guardados en este dispositivo. Vuelve a intentarlo; si el problema continúa, recarga la app.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button variant="primary" onClick={() => retry()}>
            <RotateCw />
            Reintentar
          </Button>
          <Button onClick={() => window.location.reload()}>Recargar app</Button>
        </div>
      </div>
    </main>
  );
}
