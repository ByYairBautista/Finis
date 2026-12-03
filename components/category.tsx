import {
  Briefcase,
  Bus,
  Clapperboard,
  Gift,
  GraduationCap,
  PencilRuler,
  Printer,
  Tag,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { MovementType } from "@/lib/store";

const ICONS: Record<string, LucideIcon> = {
  Transporte: Bus,
  Alimentos: UtensilsCrossed,
  Copias: Printer,
  "Materiales escolares": PencilRuler,
  Entretenimiento: Clapperboard,
  Mesada: Wallet,
  Beca: GraduationCap,
  Trabajo: Briefcase,
  Regalo: Gift,
};

/** Color fijo por categoría de gasto (no depende del orden ni del filtro) */
const EXPENSE_COLOR: Record<string, string> = {
  Transporte: "var(--cat-1)",
  Alimentos: "var(--cat-2)",
  Copias: "var(--cat-3)",
  "Materiales escolares": "var(--cat-4)",
  Entretenimiento: "var(--cat-5)",
  Otros: "var(--cat-6)",
};

export function categoryColor(category: string, type: MovementType = "gasto") {
  if (type === "ingreso") return "var(--pos)";
  return EXPENSE_COLOR[category] ?? "var(--cat-6)";
}

export function CategoryIcon({
  category,
  type,
  size = "md",
}: {
  category: string;
  type: MovementType;
  size?: "sm" | "md";
}) {
  const Icon = ICONS[category] ?? Tag;
  const color = categoryColor(category, type);
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center ${size === "sm" ? "size-7 rounded-lg [&_svg]:size-3.5" : "size-9 rounded-[10px] [&_svg]:size-[17px]"}`}
      style={{ backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
    >
      <Icon strokeWidth={1.9} />
    </span>
  );
}

export function CategoryDot({ category, type = "gasto" }: { category: string; type?: MovementType }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2 shrink-0 rounded-full"
      style={{ backgroundColor: categoryColor(category, type) }}
    />
  );
}
