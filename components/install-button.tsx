"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { Download } from "lucide-react";
import { useToast } from "./toaster";
import { Button } from "./ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function subscribeDisplayMode(cb: () => void) {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent);

type InstallState = { installable: boolean; installed: boolean; install: () => Promise<void> };
const InstallContext = createContext<InstallState>({ installable: false, installed: true, install: async () => {} });

/** Escucha beforeinstallprompt una sola vez para toda la app */
export function InstallProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [justInstalled, setJustInstalled] = useState(false);
  const standalone = useSyncExternalStore(subscribeDisplayMode, isStandalone, () => true);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // Usamos nuestro propio botón en lugar del mini-infobar
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setJustInstalled(true);
      setDeferred(null);
      toast({ variant: "success", title: "Finis quedó instalada", description: "Ábrela desde tu pantalla de inicio." });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [toast]);

  async function install() {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      setDeferred(null);
      if (outcome === "dismissed") {
        toast({ variant: "info", title: "Instalación cancelada", description: "Puedes instalarla cuando quieras desde Ajustes." });
      }
      return;
    }
    toast({
      variant: "info",
      title: "Instalar Finis",
      description: isIOS()
        ? "En Safari toca Compartir y luego «Agregar a inicio»."
        : "Abre el menú del navegador y elige «Instalar app» o «Agregar a pantalla de inicio».",
    });
  }

  const installed = standalone || justInstalled;
  return (
    <InstallContext.Provider value={{ installable: !!deferred, installed, install }}>{children}</InstallContext.Provider>
  );
}

export const useInstall = () => useContext(InstallContext);

export function InstallButton({
  variant = "secondary",
  full = false,
  label = "Instalar app",
  iconOnly = false,
}: {
  variant?: "secondary" | "ghost" | "primary";
  full?: boolean;
  label?: string;
  iconOnly?: boolean;
}) {
  const { installed, install } = useInstall();
  if (installed) return null;
  return (
    <Button
      variant={variant}
      size={iconOnly ? "icon-sm" : "sm"}
      onClick={install}
      data-testid="install-button"
      aria-label={iconOnly ? label : undefined}
      title={label}
      className={full ? "w-full justify-start" : ""}
    >
      <Download />
      {!iconOnly && label}
    </Button>
  );
}
