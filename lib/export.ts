import { MAX_MOVEMENTS, parseWallet, type Movement, type WalletState } from "./store";

function download(filename: string, content: BlobPart, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

const CSV_FORMULA = /^\s*[=+\-@]/;
const CSV_LEADING_CONTROL = /^[\t\r]/;
const CSV_NUMBER = /^-?\d+(?:\.\d+)?$/;

const csvCell = (v: string | number) => {
  let s = String(v);
  if (typeof v === "string" && (CSV_FORMULA.test(s) || CSV_LEADING_CONTROL.test(s)) && !CSV_NUMBER.test(s)) {
    s = `'${s}`;
  }
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV compatible con Excel (BOM UTF-8 para que respete acentos) */
export function exportCsv(movements: Movement[], filename = `finis-movimientos-${stamp()}.csv`) {
  const header = ["Fecha", "Hora", "Tipo", "Concepto", "Categoría", "Monto (MXN)"];
  const rows = movements.map((m) => {
    const d = new Date(m.createdAt);
    return [
      d.toLocaleDateString("es-MX"),
      d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
      m.type === "ingreso" ? "Ingreso" : "Gasto",
      m.concept,
      m.category,
      (m.type === "ingreso" ? m.amount : -m.amount).toFixed(2),
    ];
  });
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  download(filename, "﻿" + csv, "text/csv;charset=utf-8");
}

export function exportBackup(state: WalletState) {
  const data = { app: "finis", version: 1, exportedAt: new Date().toISOString(), wallet: state };
  download(`finis-respaldo-${stamp()}.json`, JSON.stringify(data, null, 2), "application/json");
}

export type BackupResult = {
  state: WalletState;
  skipped: number;
};

/** Valida un archivo de respaldo; lanza un Error con un mensaje para el usuario */
export async function readBackup(file: File): Promise<BackupResult> {
  if (file.size > 5_000_000) throw new Error("El archivo es demasiado grande para ser un respaldo de Finis.");
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("El archivo no es un JSON válido. Elige un respaldo descargado desde Finis.");
  }
  const wallet = (data as { wallet?: unknown })?.wallet ?? data;
  const raw = wallet as { movements?: unknown[] };
  if (!raw || !Array.isArray(raw.movements)) {
    throw new Error("No encontramos movimientos en el archivo. Elige un respaldo descargado desde Finis.");
  }
  if (raw.movements.length > MAX_MOVEMENTS) {
    throw new Error(`El respaldo supera el límite de ${MAX_MOVEMENTS.toLocaleString("es-MX")} movimientos.`);
  }
  const state: WalletState = { ...parseWallet(wallet), alertLevel: 0 };
  const skipped = raw.movements.length - state.movements.length;
  if (raw.movements.length > 0 && state.movements.length === 0) {
    throw new Error("Los movimientos del archivo no tienen el formato esperado.");
  }
  return { state, skipped };
}
