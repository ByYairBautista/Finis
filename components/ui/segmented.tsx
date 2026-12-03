"use client";

type Option<T extends string> = { value: T; label: React.ReactNode; tone?: "warn" | "pos" };

/** Control segmentado (radio group) */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
  className = "",
  full = false,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
  label: string;
  size?: "sm" | "md";
  className?: string;
  full?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`inline-flex rounded-[10px] bg-surface-3 p-[2.5px] ${full ? "flex w-full" : ""} ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        const toneText = active && o.tone === "warn" ? "text-warn" : active && o.tone === "pos" ? "text-pos" : "";
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`${full ? "flex-1" : ""} inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] font-medium transition-[background-color,color,box-shadow] duration-150 [&_svg]:size-4 ${
              size === "sm" ? "h-7 px-2.5 text-[13px]" : "h-[34px] px-3 text-sm"
            } ${
              active
                ? `bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--line)] ${toneText}`
                : "text-ink-2 hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
