"use client";

import { useState } from "react";
import type { DashboardData } from "@/lib/frontdesk/view-types";
import { OUTCOME_COLORS, outcomeLabel } from "@/components/outcome-badge";
import { cx, usd } from "@/lib/format";

export function DailyChart({ series, color }: { series: DashboardData["series"]; color: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...series.map((d) => d.conversations), 1);
  const active = hover !== null ? series[hover] : null;
  return (
    <div>
      <div className="mb-3 flex h-10 items-end justify-between gap-4">
        {active ? (
          <p className="text-sm">
            <span className="font-semibold">{active.label}</span> · {active.conversations} conversations · {active.afterHours} after hours ·{" "}
            <span className="font-semibold text-money">{usd(active.revenue)}</span> booked
          </p>
        ) : (
          <p className="text-sm text-muted">Hover a day for details</p>
        )}
        <div className="flex shrink-0 gap-3 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} /> Business hours
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> After hours
          </span>
        </div>
      </div>
      <div className="flex h-48 items-end gap-1.5" role="img" aria-label="Conversations per day for the last 15 days">
        {series.map((d, i) => (
          <div
            key={d.date}
            className="group flex h-full flex-1 flex-col justify-end"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <div
              className={cx("flex w-full flex-col justify-end overflow-hidden rounded-t-md transition-opacity", hover !== null && hover !== i && "opacity-50")}
              style={{ height: `${(d.conversations / max) * 100}%` }}
            >
              <div className="bg-amber-400" style={{ height: `${(d.afterHours / Math.max(d.conversations, 1)) * 100}%` }} />
              <div className="flex-1" style={{ background: color }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        {series.map((d, i) => (
          <span key={d.date} className={cx("flex-1 truncate text-center text-[10px] text-muted", i % 2 === 1 && i !== series.length - 1 && "invisible sm:visible")}>
            {d.label === "Today" ? "Today" : d.label.split(" ").slice(1).join(" ")}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HourChart({ byHour, openHour, closeHour, color }: { byHour: number[]; openHour: number; closeHour: number; color: string }) {
  const max = Math.max(...byHour, 1);
  return (
    <div>
      <div className="flex h-32 items-end gap-[3px]" role="img" aria-label="Conversations by hour of day">
        {byHour.map((n, h) => {
          const open = h >= openHour && h < closeHour;
          return (
            <div key={h} className="flex h-full flex-1 flex-col justify-end" title={`${h}:00, ${n} conversations`}>
              <div className={cx("rounded-t-sm", !open && "bg-amber-400")} style={{ height: `${(n / max) * 100}%`, background: open ? color : undefined }} />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-muted">
        <span>12a</span>
        <span>6a</span>
        <span>12p</span>
        <span>6p</span>
        <span>11p</span>
      </div>
    </div>
  );
}

export function OutcomeBar({ outcomes }: { outcomes: Record<string, number> }) {
  const entries = Object.entries(outcomes).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, n]) => s + n, 0) || 1;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label="Outcome breakdown">
        {entries.map(([k, n]) => (
          <div key={k} style={{ width: `${(n / total) * 100}%`, background: OUTCOME_COLORS[k] }} />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {entries.map(([k, n]) => (
          <li key={k} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: OUTCOME_COLORS[k] }} />
            <span className="text-muted">{outcomeLabel(k)}</span>
            <span className="ml-auto font-semibold tabular">{Math.round((n / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
