"use client";

import { ArrowLeftRight, ChartColumn, LayoutDashboard, Moon, Plus, Settings, Sun, type LucideIcon } from "lucide-react";
import { navigate, type View } from "@/lib/router";
import { levelFor, totals, type WalletState } from "@/lib/store";
import { ConnectionStatus } from "./connection-status";
import { InstallButton } from "./install-button";
import { useActions } from "./app-actions";
import { Kbd } from "./ui/misc";
import { getPrefs, setPrefs, useSystemDark, type ThemePref } from "@/lib/prefs";

const NAV: { view: View; label: string; Icon: LucideIcon }[] = [
  { view: "resumen", label: "Resumen", Icon: LayoutDashboard },
  { view: "movimientos", label: "Movimientos", Icon: ArrowLeftRight },
  { view: "estadisticas", label: "Estadísticas", Icon: ChartColumn },
  { view: "ajustes", label: "Ajustes", Icon: Settings },
];

export const VIEW_TITLE: Record<View, string> = {
  resumen: "Resumen",
  movimientos: "Movimientos",
  estadisticas: "Estadísticas",
  ajustes: "Ajustes",
};

function Logo({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/icons/icon-192.png" alt="" width={32} height={32} className={`size-8 rounded-[9px] ${className}`} />;
}

/** Botón rápido para alternar entre tema claro y oscuro */
function ThemeToggle() {
  const prefs = getPrefs();
  const systemDark = useSystemDark();
  const resolved: ThemePref = prefs.theme === "system" ? (systemDark ? "dark" : "light") : prefs.theme;
  const icon = resolved === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />;
  const label = resolved === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
  const next: ThemePref = resolved === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={() => setPrefs({ theme: next })}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink transition-colors"
    >
      {icon}
      <span className="sr-only">{label}</span>
    </button>
  );
}

/** Escritorio: barra lateral completa (lg) · Tablet: riel de iconos (md) */
export function Sidebar({ view, wallet, threshold }: { view: View; wallet: WalletState; threshold: number }) {
  const { openNew } = useActions();
  const t = totals(wallet);
  const level = levelFor(t.percent, threshold);
  const meterColor = level === 2 ? "bg-danger-mark" : level === 1 ? "bg-warn-mark" : "bg-accent";

  return (
    <aside
      aria-label="Navegación principal"
      className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-line bg-surface md:flex lg:w-[248px]"
    >
      <div className="flex h-16 items-center gap-2.5 px-5 lg:px-5">
        <Logo />
        <span className="hidden text-[17px] font-semibold tracking-[-0.02em] lg:inline">Finis</span>
      </div>

      <div className="px-3 pb-2 pt-1 lg:px-4">
        <button
          type="button"
          onClick={() => openNew()}
          data-testid="sidebar-new"
          title="Nuevo movimiento (N)"
          className="flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover active:scale-[0.98] lg:justify-start lg:px-3"
        >
          <Plus className="size-[18px]" />
          <span className="sr-only lg:not-sr-only">Nuevo movimiento</span>
          <span className="ml-auto hidden lg:inline">
            <Kbd>N</Kbd>
          </span>
        </button>
      </div>

      <nav className="mt-2 flex flex-col gap-0.5 px-3 lg:px-4">
        {NAV.map(({ view: v, label, Icon }) => {
          const active = v === view;
          return (
            <a
              key={v}
              href={v === "resumen" ? "#/" : `#/${v}`}
              aria-current={active ? "page" : undefined}
              title={label}
              onClick={(e) => {
                e.preventDefault();
                navigate(v);
              }}
              className={`group flex h-10 items-center justify-center gap-3 rounded-[10px] text-sm font-medium transition-colors lg:justify-start lg:px-3 ${
                active ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <Icon className={`size-[18px] ${active ? "text-accent-text" : "text-ink-3 group-hover:text-ink-2"}`} strokeWidth={active ? 2.1 : 1.8} />
              <span className="sr-only lg:not-sr-only">{label}</span>
            </a>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 p-3 lg:p-4">
        {/* Mini medidor del presupuesto, siempre visible en escritorio */}
        <button
          type="button"
          onClick={() => navigate("resumen")}
          className="hidden w-full rounded-xl border border-line p-3 text-left transition-colors hover:bg-surface-2 lg:block"
        >
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-ink-2">Presupuesto</span>
            <span className="font-medium tabular-nums text-ink">{Math.round(t.percent)} %</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-track">
            <div className={`h-full rounded-full ${meterColor} transition-[width] duration-500`} style={{ width: `${Math.min(t.percent, 100)}%` }} />
          </div>
        </button>
        <div className="flex flex-col items-center gap-2 lg:flex-row lg:justify-between">
          <span className="lg:hidden">
            <ConnectionStatus compact />
          </span>
          <span className="hidden lg:block">
            <ConnectionStatus />
          </span>
          <ThemeToggle />
          <div className="hidden lg:block">
            <InstallButton variant="ghost" label="Instalar" />
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Móvil: barra superior compacta */
export function MobileTopBar({ view }: { view: View }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-line bg-canvas/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
      <Logo className="size-7 rounded-lg" />
      <span className="text-[16px] font-semibold tracking-[-0.01em]">{VIEW_TITLE[view]}</span>
      <div className="ml-auto flex items-center gap-2">
        <ConnectionStatus />
        <ThemeToggle />
        <InstallButton variant="ghost" label="Instalar app" iconOnly />
      </div>
    </header>
  );
}

/** Móvil: navegación inferior con acción principal al centro */
export function BottomNav({ view }: { view: View }) {
  const { openNew } = useActions();
  const items = [NAV[0], NAV[1], null, NAV[2], NAV[3]];
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5">
        {items.map((item) => {
          if (!item) {
            return (
              <div key="new" className="grid place-items-center">
                <button
                  type="button"
                  onClick={() => openNew()}
                  aria-label="Nuevo movimiento"
                  data-testid="nav-new"
                  className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-ink shadow-[0_6px_16px_-6px_var(--accent)] transition-transform active:scale-95"
                >
                  <Plus className="size-6" />
                </button>
              </div>
            );
          }
          const active = item.view === view;
          return (
            <a
              key={item.view}
              href={item.view === "resumen" ? "#/" : `#/${item.view}`}
              aria-current={active ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.view);
              }}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${active ? "text-ink" : "text-ink-3"}`}
            >
              <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? "bg-accent-soft text-accent-text" : ""}`}>
                <item.Icon className="size-[19px]" strokeWidth={active ? 2.1 : 1.8} />
              </span>
              {item.label}
            </a>
          );
        })}
      </div>
    </nav>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between md:mb-7">
      <div className="min-w-0">
        <h1 className="sr-only text-[26px] font-semibold tracking-[-0.025em] text-ink md:not-sr-only md:block">{title}</h1>
        {description && <p className="text-sm text-ink-3 md:mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div aria-busy aria-label="Cargando" className="min-h-dvh md:pl-[72px] lg:pl-[248px]">
      <div className="fixed inset-y-0 left-0 hidden w-[72px] border-r border-line bg-surface md:block lg:w-[248px]" />
      <div className="h-14 border-b border-line md:hidden" />
      <div className="mx-auto max-w-[1360px] space-y-4 px-4 pt-6 md:px-8 md:pt-10">
        <div className="skeleton h-8 w-48 rounded-lg" />
        <div className="skeleton h-36 rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="skeleton h-56 rounded-2xl lg:col-span-2" />
          <div className="skeleton h-56 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
