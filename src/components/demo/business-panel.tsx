"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BellRing, CalendarDays, MessageSquareText, RotateCcw, Siren } from "lucide-react";
import type { Business } from "@/lib/frontdesk/types";
import type { SandboxView } from "@/lib/frontdesk/view-types";
import { cx, relativeTime } from "@/lib/format";
import { Calendar } from "./calendar";

function Panel({ icon: Icon, title, count, children }: { icon: typeof CalendarDays; title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="card flex min-h-0 flex-col p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 text-muted" aria-hidden /> {title}
        {count !== undefined && count > 0 && <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold tabular text-muted">{count}</span>}
      </h3>
      {children}
    </section>
  );
}

export function BusinessPanel({
  business,
  view,
  now,
  onReset,
  resetting,
}: {
  business: Business;
  view: SandboxView | null;
  now: number;
  onReset: () => void;
  resetting: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">The business side, live</p>
          <h2 className="text-lg font-semibold">What {business.name} sees as the AI works</h2>
        </div>
        <button
          onClick={onReset}
          disabled={resetting}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-ink hover:text-ink disabled:opacity-50"
        >
          <RotateCcw className={cx("h-3.5 w-3.5", resetting && "animate-spin")} aria-hidden /> Reset demo
        </button>
      </div>

      <Panel icon={CalendarDays} title="Appointment calendar" count={view?.aiBookings ? view.aiBookings : undefined}>
        {view ? (
          <>
            <Calendar days={view.days} color={business.brand.color} now={now} />
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: business.brand.color }} /> Booked by AI in this demo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-line bg-surface-2" /> Existing appointments
              </span>
            </div>
          </>
        ) : (
          <div className="h-[440px] animate-pulse rounded-xl bg-surface-2" />
        )}
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel icon={MessageSquareText} title="Text messages sent to customers" count={view?.messages.length}>
          <div className="scrollbar-thin max-h-56 space-y-2 overflow-y-auto">
            {!view?.messages.length && <p className="py-6 text-center text-sm text-muted">Confirmations appear here when the AI books, moves or cancels.</p>}
            <AnimatePresence initial={false}>
              {view?.messages.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-surface-2 p-3">
                  <p className="mb-1 flex justify-between text-[11px] font-semibold text-muted">
                    <span>To {m.to}</span>
                    <span>{relativeTime(m.at, now)}</span>
                  </p>
                  <p className="text-[13px] leading-snug">{m.body}</p>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </Panel>

        <Panel icon={BellRing} title="Team inbox" count={view?.tickets.length}>
          <div className="scrollbar-thin max-h-56 space-y-2 overflow-y-auto">
            {!view?.tickets.length && <p className="py-6 text-center text-sm text-muted">Callbacks, quotes and urgent transfers land here for your staff.</p>}
            <AnimatePresence initial={false}>
              {view?.tickets.map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cx(
                    "rounded-xl border p-3",
                    t.urgency === "emergency" ? "border-red-200 bg-danger-soft" : t.urgency === "high" ? "border-amber-200 bg-warn-soft" : "border-line bg-surface-2",
                  )}
                >
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
                    {t.urgency !== "normal" && <Siren className={cx("h-3 w-3", t.urgency === "emergency" ? "text-danger" : "text-warn")} aria-hidden />}
                    <span className={t.urgency === "emergency" ? "text-danger" : t.urgency === "high" ? "text-warn" : "text-muted"}>
                      {t.kind === "transfer" ? `${t.urgency} transfer` : t.kind}
                    </span>
                    <span className="ml-auto font-medium normal-case tracking-normal text-muted">{relativeTime(t.at, now)}</span>
                  </p>
                  <p className="text-[13px] leading-snug">{t.summary}</p>
                  {(t.name || t.phone) && <p className="mt-1 text-[11px] text-muted">{[t.name, t.phone].filter(Boolean).join(" · ")}</p>}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </Panel>
      </div>
    </div>
  );
}
