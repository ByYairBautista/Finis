"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { CircleCheck, CloudOff, Download, FileJson, FileSpreadsheet, Monitor, Moon, Sun, Trash2, Upload } from "lucide-react";
import { getWallet, money, type WalletState } from "@/lib/store";
import { setPrefs, THRESHOLDS, type Prefs, type ThemePref } from "@/lib/prefs";
import { exportBackup, exportCsv, readBackup } from "@/lib/export";
import { isOfflineReady } from "@/lib/pwa";
import { useActions, BudgetForm } from "../app-actions";
import { AlertsToggle } from "../alerts-toggle";
import { ConnectionStatus } from "../connection-status";
import { useInstall } from "../install-button";
import { useToast } from "../toaster";
import { PageHeader } from "../shell";
import { Button } from "../ui/button";
import { Segmented } from "../ui/segmented";
import { Panel } from "../ui/misc";

function subscribeController(cb: () => void) {
  if (!("serviceWorker" in navigator)) return () => {};
  navigator.serviceWorker.addEventListener("controllerchange", cb);
  return () => navigator.serviceWorker.removeEventListener("controllerchange", cb);
}

export function SettingsView({ wallet, prefs }: { wallet: WalletState; prefs: Prefs }) {
  const { updateBudget, setThreshold, confirm, replaceAll, clearAll } = useActions();
  const toast = useToast();
  const { installed, installable, install } = useInstall();
  const offlineReady = useSyncExternalStore(subscribeController, isOfflineReady, () => false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  async function onImport(file: File) {
    setImporting(true);
    try {
      const { state, skipped } = await readBackup(file);
      const ok = await confirm({
        title: "¿Restaurar este respaldo?",
        description: (
          <>
            Se reemplazarán tus {wallet.movements.length} movimientos actuales por los {state.movements.length} del archivo y el límite pasará a{" "}
            {money(state.budget)}. Esta acción no se puede deshacer.
          </>
        ),
        confirmLabel: "Restaurar respaldo",
        tone: "primary",
      });
      if (!ok) return;
      replaceAll(state);
      toast({
        variant: "success",
        title: "Respaldo restaurado",
        description:
          skipped > 0
            ? `${state.movements.length} movimientos importados; ${skipped} omitidos por formato inválido o duplicado.`
            : `${state.movements.length} movimientos importados.`,
      });
    } catch (err) {
      toast({ variant: "danger", title: "No se pudo restaurar", description: err instanceof Error ? err.message : "Archivo no válido." });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onClear() {
    const ok = await confirm({
      title: "¿Borrar todos los movimientos?",
      description: `Se eliminarán ${wallet.movements.length} movimientos de este dispositivo. Tu límite y tus preferencias se conservan. Descarga un respaldo antes si quieres conservarlos.`,
      confirmLabel: "Borrar todo",
      tone: "danger",
    });
    if (!ok) return;
    clearAll();
    toast({ variant: "danger", icon: "trash", title: "Movimientos borrados" });
  }

  return (
    <>
      <PageHeader title="Ajustes" description="Presupuesto, alertas, apariencia y tus datos" />

      <div className="space-y-4 lg:space-y-5">
        <Section title="Presupuesto" description="El límite que planeas gastar y cuándo quieres que te avisemos.">
          <BudgetForm id="settings-budget" inline onSave={updateBudget} key={wallet.budget} />
          <div className="mt-5">
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Avisarme al llegar al</p>
            <Segmented
              label="Umbral de alerta"
              value={String(prefs.threshold)}
              onChange={(v) => setThreshold(Number(v))}
              options={THRESHOLDS.map((t) => ({ value: String(t), label: `${t} %` }))}
            />
            <p className="mt-1.5 text-[13px] text-ink-3">Siempre recibirás un segundo aviso al agotar el presupuesto.</p>
          </div>
        </Section>

        <Section title="Notificaciones" description="Avisos del sistema que llegan aunque la app esté cerrada o sin conexión.">
          <AlertsToggle threshold={prefs.threshold} />
        </Section>

        <Section title="Apariencia" description="Elige el tema o deja que siga la configuración de tu dispositivo.">
          <Segmented<ThemePref>
            label="Tema"
            value={prefs.theme}
            onChange={(theme) => setPrefs({ theme })}
            options={[
              { value: "system", label: <><Monitor />Sistema</> },
              { value: "light", label: <><Sun />Claro</> },
              { value: "dark", label: <><Moon />Oscuro</> },
            ]}
          />
        </Section>

        <Section title="Aplicación" description="Instalación y uso sin conexión.">
          <ul className="divide-y divide-line">
            <Row label="Conexión" value={<ConnectionStatus />} />
            <Row
              label="Uso sin conexión"
              value={
                offlineReady ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-pos">
                    <CircleCheck className="size-4" />
                    Lista
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-3">
                    <CloudOff className="size-4" />
                    Preparando…
                  </span>
                )
              }
            />
            <Row
              label="Instalación"
              value={
                installed ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-pos">
                    <CircleCheck className="size-4" />
                    Instalada
                  </span>
                ) : (
                  <Button size="sm" variant={installable ? "primary" : "secondary"} onClick={install} data-testid="install-button-settings">
                    <Download />
                    Instalar app
                  </Button>
                )
              }
            />
          </ul>
        </Section>

        <Section title="Tus datos" description="Todo se guarda solo en este dispositivo. Descarga un respaldo para moverlo a otro.">
          <div className="grid gap-2 sm:grid-cols-3">
            <Button
              onClick={() => {
                if (!wallet.movements.length) return toast({ variant: "info", title: "No hay movimientos para exportar" });
                exportCsv(wallet.movements);
                toast({ variant: "success", title: "CSV descargado", description: "Puedes abrirlo en Excel o Google Sheets." });
              }}
              className="justify-start"
            >
              <FileSpreadsheet />
              Exportar CSV
            </Button>
            <Button
              onClick={() => {
                exportBackup(getWallet());
                toast({ variant: "success", title: "Respaldo descargado" });
              }}
              className="justify-start"
              data-testid="backup"
            >
              <FileJson />
              Descargar respaldo
            </Button>
            <Button onClick={() => fileRef.current?.click()} disabled={importing} className="justify-start">
              <Upload />
              {importing ? "Leyendo archivo…" : "Restaurar respaldo"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              data-testid="import-input"
              onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])}
            />
          </div>
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-danger/25 bg-danger-soft/50 p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-sm font-medium text-ink">Borrar todos los movimientos</p>
              <p className="mt-0.5 text-[13px] text-ink-2">Elimina el historial de este dispositivo. No se puede deshacer.</p>
            </div>
            <Button variant="danger" size="sm" onClick={onClear} disabled={!wallet.movements.length} data-testid="clear-all">
              <Trash2 />
              Borrar todo
            </Button>
          </div>
        </Section>

        <p className="pb-2 text-center text-[12px] text-ink-3">Finis funciona sin conexión. Tus datos nunca salen de este dispositivo.</p>
      </div>
    </>
  );
}

/** Sección de ajustes: descripción a la izquierda en escritorio, controles a la derecha */
function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Panel className="grid gap-5 p-6 lg:grid-cols-[minmax(0,300px)_1fr] lg:gap-12 lg:p-8">
      <div>
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </Panel>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <li className="flex min-h-12 items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <span className="text-sm text-ink-2">{label}</span>
      {value}
    </li>
  );
}
