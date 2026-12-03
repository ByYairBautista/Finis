"use client";

import { useEffect } from "react";
import { useWallet } from "@/lib/store";
import { applyTheme, getPrefs, usePrefs } from "@/lib/prefs";
import { useView } from "@/lib/router";
import { registerServiceWorker } from "@/lib/pwa";
import { Toaster } from "./toaster";
import { InstallProvider } from "./install-button";
import { ActionsProvider, useActions } from "./app-actions";
import { BottomNav, MobileTopBar, ShellSkeleton, Sidebar } from "./shell";
import { OverviewView } from "./views/overview";
import { MovementsView } from "./views/movements";
import { StatsView } from "./views/stats";
import { SettingsView } from "./views/settings";

export function WalletApp() {
  return (
    <Toaster>
      <InstallProvider>
        <ActionsProvider>
          <AppShell />
        </ActionsProvider>
      </InstallProvider>
    </Toaster>
  );
}

function AppShell() {
  const wallet = useWallet();
  const prefs = usePrefs();
  const view = useView();
  const { openNew } = useActions();

  useEffect(() => {
    registerServiceWorker();
  }, []);

  // Sigue el tema del sistema cuando la preferencia es "Sistema"
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(getPrefs().theme);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Atajo de teclado: N abre "Nuevo movimiento"
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        openNew();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openNew]);

  if (!wallet || !prefs) return <ShellSkeleton />;

  return (
    <div className="min-h-dvh md:pl-[72px] lg:pl-[248px]">
      <Sidebar view={view} wallet={wallet} threshold={prefs.threshold} />
      <MobileTopBar view={view} />
      <main className="mx-auto w-full max-w-[1360px] px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-4 md:px-8 md:pb-12 md:pt-8 2xl:max-w-[1480px] 2xl:px-12">
        <div key={view} className="view-enter">
          {view === "resumen" && <OverviewView wallet={wallet} threshold={prefs.threshold} />}
          {view === "movimientos" && <MovementsView wallet={wallet} />}
          {view === "estadisticas" && <StatsView wallet={wallet} />}
          {view === "ajustes" && <SettingsView wallet={wallet} prefs={prefs} />}
        </div>
      </main>
      <BottomNav view={view} />
    </div>
  );
}
