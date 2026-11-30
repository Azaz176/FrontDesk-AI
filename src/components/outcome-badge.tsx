import { cx } from "@/lib/format";

const STYLES: Record<string, { label: string; className: string }> = {
  booked: { label: "Booked", className: "bg-money-soft text-money border-emerald-200" },
  rescheduled: { label: "Rescheduled", className: "bg-brand-soft text-brand-ink border-indigo-200" },
  cancelled: { label: "Cancelled", className: "bg-surface-2 text-muted border-line" },
  answered: { label: "Answered", className: "bg-sky-50 text-sky-800 border-sky-200" },
  message: { label: "Message taken", className: "bg-warn-soft text-warn border-amber-200" },
  escalated: { label: "Escalated", className: "bg-danger-soft text-danger border-red-200" },
  abandoned: { label: "Hung up", className: "bg-surface-2 text-muted border-line" },
};

export const OUTCOME_COLORS: Record<string, string> = {
  booked: "#059669",
  answered: "#0ea5e9",
  rescheduled: "#6366f1",
  message: "#f59e0b",
  escalated: "#dc2626",
  cancelled: "#94a3b8",
  abandoned: "#cbd5e1",
};

export function OutcomeBadge({ outcome }: { outcome: string }) {
  const style = STYLES[outcome] ?? STYLES.answered;
  return <span className={cx("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold", style.className)}>{style.label}</span>;
}

export const outcomeLabel = (outcome: string) => STYLES[outcome]?.label ?? outcome;
