"use client";

import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import type { CalendarDay } from "@/lib/frontdesk/view-types";
import { cx } from "@/lib/format";

const PX_PER_MIN = 0.8;
const FRESH_MS = 90_000;

function hourLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  return `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "p" : "a"}`;
}

export function Calendar({ days, color, now }: { days: CalendarDay[]; color: string; now: number }) {
  const scroller = useRef<HTMLDivElement>(null);
  const open = Math.min(...days.map((d) => d.open));
  const close = Math.max(...days.map((d) => d.close));
  const height = (close - open) * PX_PER_MIN;
  const hours: number[] = [];
  for (let m = Math.ceil(open / 60) * 60; m < close; m += 60) hours.push(m);

  const newest = days
    .flatMap((d) => d.appointments)
    .filter((a) => a.source === "ai")
    .sort((a, b) => b.createdAt - a.createdAt)[0];

  // Bring a just-booked appointment into view so the viewer sees it land.
  useEffect(() => {
    if (!newest || now - newest.createdAt > FRESH_MS) return;
    scroller.current?.querySelector(`[data-appt="${newest.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  }, [newest, now]);

  if (!days.length) return null;

  return (
    <div ref={scroller} className="scrollbar-thin max-h-[440px] overflow-auto rounded-xl border border-line bg-surface">
      <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `44px repeat(${days.length}, minmax(0, 1fr))` }}>
        <div className="sticky top-0 z-20 border-b border-line bg-surface" />
        {days.map((d) => (
          <div key={d.date} className="sticky top-0 z-20 border-b border-l border-line bg-surface px-2 py-2 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{d.shortLabel}</p>
            <p className="text-[11px] text-muted/80">{d.appointments.length} booked</p>
          </div>
        ))}

        <div className="relative" style={{ height }}>
          {hours.map((m) => (
            <span key={m} className="absolute right-1.5 -translate-y-1/2 text-[10px] font-medium text-muted" style={{ top: (m - open) * PX_PER_MIN }}>
              {hourLabel(m)}
            </span>
          ))}
        </div>

        {days.map((d) => (
          <div key={d.date} className="relative border-l border-line" style={{ height }}>
            {hours.map((m) => (
              <div key={m} className="absolute inset-x-0 border-t border-dashed border-line/80" style={{ top: (m - open) * PX_PER_MIN }} />
            ))}
            {d.open > open && <div className="absolute inset-x-0 top-0 bg-surface-2/70" style={{ height: (d.open - open) * PX_PER_MIN }} />}
            {d.close < close && <div className="absolute inset-x-0 bottom-0 bg-surface-2/70" style={{ height: (close - d.close) * PX_PER_MIN }} />}
            {d.appointments.map((a) => {
              const ai = a.source === "ai";
              const fresh = ai && now - a.createdAt < FRESH_MS;
              return (
                <div
                  key={a.id}
                  data-appt={a.id}
                  title={`${a.timeLabel} · ${a.service} · ${a.customer}`}
                  className={cx(
                    "absolute inset-x-1 overflow-hidden rounded-md px-1.5 py-1 text-[10.5px] leading-tight transition-all",
                    ai ? "z-10 text-white shadow-md" : "border border-line bg-surface-2 text-muted",
                    fresh && "ring-2 ring-offset-1",
                  )}
                  style={{
                    top: (a.start - open) * PX_PER_MIN + 1,
                    height: Math.max(a.durationMin * PX_PER_MIN - 2, 18),
                    ...(ai ? { background: color, ["--tw-ring-color" as string]: color } : {}),
                  }}
                >
                  <p className="flex items-center gap-1 truncate font-semibold">
                    {ai && <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden />}
                    {a.customer}
                  </p>
                  {a.durationMin * PX_PER_MIN > 30 && <p className={cx("truncate", ai ? "text-white/85" : "")}>{a.service}</p>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
