"use client";

import { useRef, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { CATEGORIES, type Movement, type MovementType } from "@/lib/store";
import { dayKey } from "@/lib/stats";
import { Dialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { Field, Input } from "./ui/field";
import { Segmented } from "./ui/segmented";
import { CategoryIcon } from "./category";

export type MovementDraft = Omit<Movement, "id">;
export type DialogState = { mode: "new"; prefill?: Partial<Movement> } | { mode: "edit"; movement: Movement } | null;

/** Combina la fecha elegida con la hora: ahora si es hoy, o la hora original al editar */
function withDate(dateStr: string, base?: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const now = new Date();
  const ref = base ? new Date(base) : now;
  const isToday = dateStr === dayKey(now);
  const time = !base && isToday ? now : ref;
  const out = new Date(y, m - 1, d, time.getHours(), time.getMinutes(), time.getSeconds());
  // Si no es hoy y es nuevo, usa mediodía para no depender de la hora actual
  if (!base && !isToday) out.setHours(12, 0, 0, 0);
  return out.toISOString();
}

export function MovementDialog({
  state,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}: {
  state: DialogState;
  onClose: () => void;
  onSave: (draft: MovementDraft, id?: string) => void;
  onDelete: (m: Movement) => void;
  onDuplicate: (m: Movement) => void;
}) {
  const editing = state?.mode === "edit" ? state.movement : null;
  const title = editing ? "Editar movimiento" : "Nuevo movimiento";
  return (
    <Dialog
      open={!!state}
      onClose={onClose}
      title={title}
      sheet
      testId="movement-dialog"
      footer={
        <>
          {editing && (
            <div className="mr-auto flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => onDelete(editing)} className="text-danger hover:bg-danger-soft hover:text-danger" data-testid="dialog-delete">
                <Trash2 />
                Eliminar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onDuplicate(editing)} data-testid="dialog-duplicate">
                <Copy />
                <span className="max-sm:sr-only">Duplicar</span>
              </Button>
            </div>
          )}
          <Button onClick={onClose} className="max-sm:flex-1">
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="movement-form" data-testid="submit-movement" className="max-sm:flex-1">
            {editing ? "Guardar cambios" : "Guardar movimiento"}
          </Button>
        </>
      }
    >
      {state && (
        <MovementForm
          key={editing?.id ?? JSON.stringify(state.mode === "new" ? state.prefill ?? {} : {})}
          editing={editing}
          prefill={state.mode === "new" ? state.prefill : undefined}
          onSave={onSave}
        />
      )}
    </Dialog>
  );
}

function MovementForm({
  editing,
  prefill,
  onSave,
}: {
  editing: Movement | null;
  prefill?: Partial<Movement>;
  onSave: (draft: MovementDraft, id?: string) => void;
}) {
  const src = editing ?? prefill ?? {};
  const [type, setType] = useState<MovementType>(src.type ?? "gasto");
  const [amount, setAmount] = useState(src.amount ? String(src.amount) : "");
  const [concept, setConcept] = useState(src.concept ?? "");
  const [category, setCategory] = useState(src.category ?? CATEGORIES[src.type ?? "gasto"][0]);
  const [date, setDate] = useState(dayKey(editing ? new Date(editing.createdAt) : new Date()));
  const [errors, setErrors] = useState<{ amount?: string; concept?: string; date?: string }>({});
  const amountRef = useRef<HTMLInputElement>(null);
  const conceptRef = useRef<HTMLInputElement>(null);

  function changeType(t: MovementType) {
    setType(t);
    if (!CATEGORIES[t].includes(category)) setCategory(CATEGORIES[t][0]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(",", "."));
    const next: typeof errors = {};
    if (!amount.trim()) next.amount = "Escribe el monto.";
    else if (!Number.isFinite(n) || n <= 0) next.amount = "El monto debe ser mayor a $0.";
    else if (n > 10_000_000) next.amount = "El monto es demasiado grande.";
    if (!concept.trim()) next.concept = "Escribe en qué gastaste o de dónde vino el dinero.";
    if (!date) next.date = "Elige una fecha.";
    else if (date > dayKey(new Date())) next.date = "La fecha no puede ser futura.";
    setErrors(next);
    if (next.amount) return amountRef.current?.focus();
    if (next.concept) return conceptRef.current?.focus();
    if (next.date) return;
    onSave(
      {
        type,
        amount: Math.round(n * 100) / 100,
        concept: concept.trim(),
        category,
        createdAt: withDate(date, editing?.createdAt),
      },
      editing?.id
    );
  }

  return (
    <form id="movement-form" data-testid="movement-form" onSubmit={submit} noValidate className="space-y-5">
      <Segmented
        label="Tipo de movimiento"
        value={type}
        onChange={changeType}
        full
        options={[
          { value: "gasto", label: "Gasto", tone: "warn" },
          { value: "ingreso", label: "Ingreso", tone: "pos" },
        ]}
      />

      <Field label="Monto" htmlFor="amount" error={errors.amount}>
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-medium text-ink-3">
            $
          </span>
          <input
            ref={amountRef}
            id="amount"
            name="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            autoFocus={!editing}
            placeholder="0.00"
            value={amount}
            aria-invalid={!!errors.amount || undefined}
            aria-describedby={errors.amount ? "amount-error" : undefined}
            onChange={(e) => setAmount(e.target.value)}
            className={`h-16 w-full rounded-xl border bg-surface pl-10 pr-16 text-[28px] font-semibold tracking-[-0.02em] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-line-strong focus:shadow-[0_0_0_3px_var(--focus)] ${
              errors.amount ? "border-danger" : "border-line focus:border-accent"
            }`}
          />
          <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-ink-3">
            MXN
          </span>
        </div>
      </Field>

      <Field label="Concepto" htmlFor="concept" error={errors.concept}>
        <Input
          ref={conceptRef}
          id="concept"
          name="concept"
          maxLength={60}
          autoComplete="off"
          invalid={!!errors.concept}
          placeholder={type === "gasto" ? "Ej. Pasaje del camión" : "Ej. Mesada semanal"}
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
        />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Categoría</legend>
        <div role="radiogroup" aria-label="Categoría" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CATEGORIES[type].map((c) => {
            const active = c === category;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setCategory(c)}
                className={`flex min-h-11 items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-left text-[13px] font-medium transition-[border-color,background-color,box-shadow] ${
                  active ? "border-accent bg-accent-soft text-ink shadow-[0_0_0_1px_var(--accent)]" : "border-line text-ink-2 hover:border-line-strong hover:bg-surface-2"
                }`}
              >
                <CategoryIcon category={c} type={type} size="sm" />
                <span className="leading-tight">{c}</span>
              </button>
            );
          })}
        </div>
        {/* Select oculto para compatibilidad con lectores y pruebas automatizadas */}
        <select id="category" aria-hidden tabIndex={-1} className="sr-only" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES[type].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </fieldset>

      <Field label="Fecha" htmlFor="date" error={errors.date}>
        <Input id="date" type="date" value={date} max={dayKey(new Date())} invalid={!!errors.date} onChange={(e) => setDate(e.target.value)} />
      </Field>
    </form>
  );
}
