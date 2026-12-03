"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { getWallet, levelFor, money, newId, setWallet, totals, type Movement, type WalletState } from "@/lib/store";
import { getPrefs, setPrefs } from "@/lib/prefs";
import { sendBudgetAlert } from "@/lib/pwa";
import { useToast } from "./toaster";
import { MovementDialog, type DialogState, type MovementDraft } from "./movement-dialog";
import { Dialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { Field, Input } from "./ui/field";

type ConfirmOptions = {
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
};

type Actions = {
  openNew: (prefill?: Partial<Movement>) => void;
  openEdit: (m: Movement) => void;
  openBudget: () => void;
  repeat: (m: Movement) => void;
  remove: (m: Movement) => void;
  updateBudget: (n: number) => void;
  setThreshold: (n: number) => void;
  replaceAll: (state: WalletState) => void;
  clearAll: () => void;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  /** id del último movimiento creado, para resaltarlo en las listas */
  lastAddedId: string | null;
};

const ActionsContext = createContext<Actions | null>(null);

export function useActions() {
  const ctx = useContext(ActionsContext);
  if (!ctx) throw new Error("useActions debe usarse dentro de <ActionsProvider>");
  return ctx;
}

export function ActionsProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((id: string) => {
    setLastAddedId(id);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setLastAddedId(null), 1500);
  }, []);

  /** Revisa el umbral tras cada cambio y dispara la alerta nativa una sola vez por nivel */
  const checkBudget = useCallback(
    async (next: WalletState) => {
      const { threshold } = getPrefs();
      const t = totals(next);
      const level = levelFor(t.percent, threshold);
      if (level === next.alertLevel) return;
      setWallet((s) => ({ ...s, alertLevel: level }));
      if (level < next.alertLevel || level === 0) return; // bajó de nivel: solo se reinicia

      const sent = await sendBudgetAlert({
        level,
        percent: t.percent,
        spent: money(t.expenses),
        budget: money(next.budget),
        remaining: money(Math.max(t.remaining, 0)),
      });
      toast({
        variant: level === 2 ? "danger" : "warning",
        title: level === 2 ? "Presupuesto agotado" : `Llevas el ${Math.round(t.percent)} % de tu presupuesto`,
        description: sent ? "Te enviamos una notificación del sistema." : "Activa las alertas para recibir notificaciones del sistema.",
      });
    },
    [toast]
  );

  const addMovement = useCallback(
    (draft: MovementDraft, silent = false) => {
      const m: Movement = { ...draft, id: newId() };
      const next = setWallet((s) => ({ ...s, movements: [m, ...s.movements] }));
      flash(m.id);
      if (!silent) {
        toast(
          m.type === "ingreso"
            ? { variant: "success", title: "Ingreso registrado", description: `${m.concept}: +${money(m.amount)}` }
            : { variant: "warning", title: "Gasto registrado", description: `${m.concept}: −${money(m.amount)}` }
        );
      }
      checkBudget(next);
      return m;
    },
    [checkBudget, flash, toast]
  );

  const save = useCallback(
    (draft: MovementDraft, id?: string) => {
      if (id) {
        const next = setWallet((s) => ({ ...s, movements: s.movements.map((m) => (m.id === id ? { ...m, ...draft } : m)) }));
        toast({ variant: "success", title: "Cambios guardados", description: `${draft.concept}: ${money(draft.amount)}` });
        checkBudget(next);
      } else {
        addMovement(draft);
      }
      setDialog(null);
    },
    [addMovement, checkBudget, toast]
  );

  const remove = useCallback(
    (m: Movement) => {
      const next = setWallet((s) => ({ ...s, movements: s.movements.filter((x) => x.id !== m.id) }));
      setDialog((d) => (d?.mode === "edit" && d.movement.id === m.id ? null : d));
      toast({
        variant: "danger",
        icon: "trash",
        title: "Movimiento eliminado",
        description: `${m.concept}: ${money(m.amount)}`,
        action: {
          label: "Deshacer",
          onClick: () => {
            const restored = setWallet((s) => ({
              ...s,
              movements: [m, ...s.movements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
            }));
            flash(m.id);
            toast({ variant: "success", title: "Movimiento restaurado" });
            checkBudget(restored);
          },
        },
      });
      checkBudget(next);
    },
    [checkBudget, flash, toast]
  );

  /** Registra de nuevo un movimiento con la fecha de hoy (registro rápido / duplicar) */
  const repeat = useCallback(
    (m: Movement) => {
      const copy = addMovement({ concept: m.concept, amount: m.amount, type: m.type, category: m.category, createdAt: new Date().toISOString() }, true);
      setDialog(null);
      toast({
        variant: m.type === "ingreso" ? "success" : "warning",
        title: m.type === "ingreso" ? "Ingreso registrado" : "Gasto registrado",
        description: `${m.concept}: ${m.type === "ingreso" ? "+" : "−"}${money(m.amount)}`,
        action: {
          label: "Deshacer",
          onClick: () => {
            const next = setWallet((s) => ({ ...s, movements: s.movements.filter((x) => x.id !== copy.id) }));
            checkBudget(next);
          },
        },
      });
    },
    [addMovement, checkBudget, toast]
  );

  const updateBudget = useCallback(
    (budget: number) => {
      const next = setWallet((s) => ({ ...s, budget }));
      toast({ variant: "success", title: "Presupuesto actualizado", description: `Nuevo límite: ${money(budget)}` });
      checkBudget(next);
    },
    [checkBudget, toast]
  );

  const setThreshold = useCallback(
    (threshold: number) => {
      setPrefs({ threshold });
      toast({ variant: "success", title: "Umbral de alerta actualizado", description: `Te avisaremos al llegar al ${threshold} %.` });
      checkBudget(getWallet());
    },
    [checkBudget, toast]
  );

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...o, resolve })),
    []
  );

  const closeConfirm = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirmState(null);
  };

  const replaceAll = useCallback(
    (state: WalletState) => {
      const next = setWallet(() => state);
      checkBudget(next);
    },
    [checkBudget]
  );

  const clearAll = useCallback(() => {
    setWallet((s) => ({ ...s, movements: [], alertLevel: 0 }));
  }, []);

  const value: Actions = {
    openNew: (prefill) => setDialog({ mode: "new", prefill }),
    openEdit: (movement) => setDialog({ mode: "edit", movement }),
    openBudget: () => setBudgetOpen(true),
    repeat,
    remove,
    updateBudget,
    setThreshold,
    replaceAll,
    clearAll,
    confirm,
    lastAddedId,
  };

  return (
    <ActionsContext.Provider value={value}>
      {children}
      <MovementDialog state={dialog} onClose={() => setDialog(null)} onSave={save} onDelete={remove} onDuplicate={repeat} />
      <BudgetDialog
        open={budgetOpen}
        onClose={() => setBudgetOpen(false)}
        onSave={(n) => {
          updateBudget(n);
          setBudgetOpen(false);
        }}
      />
      <Dialog
        open={!!confirmState}
        onClose={() => closeConfirm(false)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description}
        size="sm"
        testId="confirm-dialog"
        footer={
          <>
            <Button onClick={() => closeConfirm(false)}>Cancelar</Button>
            <Button variant={confirmState?.tone === "danger" ? "danger" : "primary"} onClick={() => closeConfirm(true)} data-testid="confirm-accept">
              {confirmState?.confirmLabel}
            </Button>
          </>
        }
      />
    </ActionsContext.Provider>
  );
}

function BudgetDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (n: number) => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Presupuesto límite"
      description="Es el dinero que planeas gastar. La barra mide cuánto llevas gastado de este límite."
      size="sm"
      testId="budget-dialog"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="budget-form" data-testid="budget-save">
            Guardar límite
          </Button>
        </>
      }
    >
      {open && <BudgetForm onSave={onSave} />}
    </Dialog>
  );
}

export function BudgetForm({ onSave, id = "budget-form", inline = false }: { onSave: (n: number) => void; id?: string; inline?: boolean }) {
  const [draft, setDraft] = useState(String(getWallet().budget));
  const [error, setError] = useState<string | null>(null);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(draft.replace(",", "."));
    if (!draft.trim() || !Number.isFinite(n) || n <= 0) return setError("Escribe un monto mayor a $0.");
    if (n > 100_000_000) return setError("El monto es demasiado grande.");
    setError(null);
    onSave(Math.round(n * 100) / 100);
  }
  return (
    <form id={id} onSubmit={submit} noValidate className={inline ? "flex flex-col gap-2 sm:flex-row sm:items-start" : ""}>
      <Field label="Límite (MXN)" htmlFor={`${id}-input`} error={error} className={inline ? "flex-1 sm:max-w-xs" : ""}>
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-3">
            $
          </span>
          <Input
            id={`${id}-input`}
            data-testid="budget-input"
            type="number"
            inputMode="decimal"
            min="1"
            step="0.01"
            autoFocus={!inline}
            invalid={!!error}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="pl-7"
          />
        </div>
      </Field>
      {inline && (
        <Button type="submit" variant="primary" className="sm:mt-[26px]" data-testid="budget-inline-save">
          Guardar límite
        </Button>
      )}
    </form>
  );
}
