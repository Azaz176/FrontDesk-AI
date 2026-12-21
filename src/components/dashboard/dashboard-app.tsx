"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarCheck,
  CircleDollarSign,
  Clock3,
  HelpCircle,
  ListTodo,
  MessageCircle,
  Moon,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { getBusiness } from "@/lib/frontdesk/businesses";
import type { DashboardConversation, DashboardData } from "@/lib/frontdesk/view-types";
import { useSandboxId } from "@/lib/client/use-sandbox";
import { usePolledJson } from "@/lib/client/use-polled-json";
import { cx, duration, pct, relativeTime, usd } from "@/lib/format";
import { Logo } from "@/components/site/logo";
import { BusinessSwitcher } from "@/components/business-switcher";
import { OutcomeBadge } from "@/components/outcome-badge";
import { DailyChart, HourChart, OutcomeBar } from "./charts";

function Kpi({ icon: Icon, label, value, sub, accent }: { icon: typeof PhoneCall; label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className={cx("card p-4 sm:p-5", accent && "border-emerald-200 bg-gradient-to-br from-money-soft to-surface")}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <Icon className={cx("h-3.5 w-3.5", accent && "text-money")} aria-hidden /> {label}
      </p>
      <p className={cx("mt-2 text-2xl font-bold tracking-tight tabular sm:text-3xl", accent && "text-money")}>{value}</p>
      <p className="mt-0.5 text-xs text-muted">{sub}</p>
    </div>
  );
}

function Card({ title, icon: Icon, children, className }: { title: string; icon: typeof PhoneCall; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("card p-5", className)}>
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 text-muted" aria-hidden /> {title}
      </h2>
      {children}
    </section>
  );
}

function TranscriptDrawer({ conversation, onClose, color, now }: { conversation: DashboardConversation; onClose: () => void; color: string; now: number }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} aria-label="Close" tabIndex={-1} />
      <div className="relative flex h-full w-full max-w-lg flex-col bg-surface shadow-2xl">
        <div className="flex items-start gap-3 border-b border-line p-5">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted">
              {conversation.channel === "voice" ? <PhoneCall className="h-3.5 w-3.5" aria-hidden /> : <MessageCircle className="h-3.5 w-3.5" aria-hidden />}
              {conversation.channel === "voice" ? "Phone call" : "Website chat"} · {relativeTime(conversation.startedAt, now)} · {duration(conversation.durationSec)}
              {conversation.afterHours && <span className="rounded-full bg-amber-100 px-1.5 text-[10px] text-amber-800">after hours</span>}
            </p>
            <h2 id="drawer-title" className="mt-1 text-lg font-semibold">
              {conversation.callerName ?? "Unknown caller"}
            </h2>
          </div>
          <button ref={closeRef} onClick={onClose} className="rounded-full p-2 hover:bg-surface-2" aria-label="Close transcript">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="space-y-2 border-b border-line bg-surface-2/50 p-5">
          <div className="flex items-center gap-2">
            {conversation.outcome && <OutcomeBadge outcome={conversation.outcome} />}
            {conversation.valueUsd > 0 && <span className="text-sm font-bold text-money tabular">{usd(conversation.valueUsd)}</span>}
            {conversation.sentiment && <span className="ml-auto text-xs capitalize text-muted">Sentiment: {conversation.sentiment}</span>}
          </div>
          <p className="text-sm leading-relaxed">{conversation.summary ?? "Summary is being written…"}</p>
          {conversation.followUp && <p className="text-xs font-medium text-warn">Follow-up: {conversation.followUp}</p>}
        </div>
        <div className="scrollbar-thin flex-1 space-y-2 overflow-y-auto p-5">
          {conversation.transcript.map((t, i) =>
            t.role === "tool" ? (
              <p key={i} className="text-center text-[11px] font-semibold text-muted">
                ⚙ {t.text}
              </p>
            ) : (
              <div key={i} className={t.role === "caller" ? "flex justify-end" : "flex"}>
                <p
                  className={cx("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm", t.role === "caller" ? "rounded-br-md text-white" : "rounded-bl-md bg-surface-2")}
                  style={t.role === "caller" ? { background: color } : undefined}
                >
                  {t.text}
                </p>
              </div>
            ),
          )}
          {!conversation.transcript.length && <p className="text-sm text-muted">No transcript recorded.</p>}
        </div>
      </div>
    </div>
  );
}

export function DashboardApp() {
  const params = useSearchParams();
  const business = getBusiness(params.get("business"));
  const sandboxId = useSandboxId();
  const url = sandboxId ? `/api/dashboard?businessId=${business.id}&sandboxId=${sandboxId}` : null;
  const { data, error } = usePolledJson<DashboardData>(url, 8000);
  const [open, setOpen] = useState<DashboardConversation | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const color = business.brand.color;
  const weekday = business.hours[2] ?? business.hours[3] ?? [9, 17];
  const k = data?.kpis;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="hidden sm:block">
            <Logo />
          </div>
          <BusinessSwitcher value={business.id} />
          <Link
            href={`/demo?business=${business.id}`}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            style={{ background: color }}
          >
            <PhoneCall className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Call {business.receptionistName}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pb-16 pt-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Owner dashboard · last 14 days</p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{business.name}</h1>
          </div>
          {k && k.yourConversations > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Includes your {k.yourConversations} demo conversation{k.yourConversations > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {error && !data && <p className="card p-4 text-sm text-danger">Couldn&apos;t load the dashboard: {error}</p>}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {k ? (
            <>
              <Kpi icon={CircleDollarSign} accent label="Revenue booked by AI" value={usd(k.revenue)} sub={`${usd(k.afterHoursRevenue)} of it after hours`} />
              <Kpi icon={PhoneCall} label="Conversations handled" value={k.conversations.toLocaleString()} sub={`${pct(k.voiceShare)} calls · ${pct(1 - k.voiceShare)} chats`} />
              <Kpi icon={CalendarCheck} label="Appointments booked" value={k.bookings.toLocaleString()} sub={`${pct(k.bookingRate)} of conversations`} />
              <Kpi icon={Moon} label="Answered after hours" value={k.afterHours.toLocaleString()} sub={`${pct(k.afterHoursShare)}: calls that used to go to voicemail`} />
              <Kpi icon={ShieldCheck} label="Resolved without staff" value={pct(k.resolvedRate)} sub={`${k.escalations} sent to your team`} />
              <Kpi icon={Timer} label="Front-desk time saved" value={`${Math.round(k.hoursSaved)} hrs`} sub={`~${data.assumptions.staffMinPerContact} min per contact`} />
              <Kpi icon={Clock3} label="Average conversation" value={duration(k.avgHandleSec)} sub="Answered in ~2 seconds" />
              <Kpi icon={CircleDollarSign} label="Revenue per conversation" value={usd(k.revenue / Math.max(k.conversations, 1))} sub="Across calls and chats" />
            </>
          ) : (
            Array.from({ length: 8 }, (_, i) => <div key={i} className="card h-[108px] animate-pulse bg-surface-2" />)
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card title="Conversations per day" icon={CalendarCheck} className="lg:col-span-2">
            {data ? <DailyChart series={data.series} color={color} /> : <div className="h-60 animate-pulse rounded-lg bg-surface-2" />}
          </Card>
          <Card title="What happened" icon={ListTodo}>
            {data ? <OutcomeBar outcomes={data.outcomes} /> : <div className="h-40 animate-pulse rounded-lg bg-surface-2" />}
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card title="Recent conversations" icon={MessageCircle} className="lg:col-span-2">
            <div className="scrollbar-thin -mx-2 max-h-[560px] overflow-y-auto">
              <ul className="divide-y divide-line">
                {data?.recent.map((c) => (
                  <li key={c.id}>
                    <button onClick={() => setOpen(c)} className="flex w-full items-start gap-3 rounded-lg px-2 py-3 text-left transition hover:bg-surface-2/70">
                      <span
                        className={cx("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", c.yours ? "text-white" : "bg-surface-2 text-muted")}
                        style={c.yours ? { background: color } : undefined}
                      >
                        {c.channel === "voice" ? <PhoneCall className="h-3.5 w-3.5" aria-hidden /> : <MessageCircle className="h-3.5 w-3.5" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-semibold">{c.callerName ?? "Unknown caller"}</span>
                          {c.live ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" /> Live
                            </span>
                          ) : (
                            c.outcome && <OutcomeBadge outcome={c.outcome} />
                          )}
                          {c.yours && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink">You</span>}
                          {c.afterHours && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">After hours</span>}
                        </span>
                        <span className="mt-1 line-clamp-2 block text-sm text-muted">{c.summary ?? (c.live ? "Conversation in progress…" : "Writing summary…")}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-xs text-muted">{relativeTime(c.startedAt, now)}</span>
                        {c.valueUsd > 0 && <span className="block text-sm font-bold text-money tabular">{usd(c.valueUsd)}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {!data && <div className="h-96 animate-pulse rounded-lg bg-surface-2" />}
            </div>
          </Card>

          <div className="space-y-6">
            <Card title="When customers reach out" icon={Clock3}>
              {data ? (
                <>
                  <HourChart byHour={data.byHour} openHour={weekday[0]} closeHour={weekday[1]} color={color} />
                  <p className="mt-3 text-xs text-muted">
                    <span className="font-semibold text-amber-700">Amber</span> = outside opening hours, when calls would normally go to voicemail.
                  </p>
                </>
              ) : (
                <div className="h-36 animate-pulse rounded-lg bg-surface-2" />
              )}
            </Card>

            <Card title="Follow-ups for your team" icon={ListTodo}>
              <ul className="space-y-2">
                {data?.followUps.map((f, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", f.urgency === "emergency" ? "bg-red-600" : f.urgency === "high" ? "bg-amber-500" : "bg-line-strong")} />
                    <span className="flex-1">{f.text}</span>
                    {f.yours && <span className="rounded-full bg-brand-soft px-1.5 text-[10px] font-semibold text-brand-ink">You</span>}
                  </li>
                ))}
                {data && !data.followUps.length && <li className="text-sm text-muted">Nothing pending.</li>}
              </ul>
            </Card>

            <Card title="Questions the AI couldn't answer" icon={HelpCircle}>
              <ul className="space-y-2">
                {data?.gaps.map((g, i) => (
                  <li key={i} className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
                    &ldquo;{g.question}&rdquo;
                    {g.yours && <span className="ml-1.5 rounded-full bg-brand-soft px-1.5 text-[10px] font-semibold text-brand-ink">You</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">Add answers to the knowledge base and the AI handles them next time.</p>
            </Card>
          </div>
        </div>

        <p className="text-center text-xs text-muted">
          Demo data: 14 days of simulated history for a fictional business, plus your own live conversations. Time saved assumes ~
          {data?.assumptions.staffMinPerContact ?? 4} minutes of staff time per contact and {data?.assumptions.adminMinPerBooking ?? 2} minutes of admin per booking.
        </p>
      </main>

      {open && <TranscriptDrawer conversation={open} onClose={() => setOpen(null)} color={color} now={now} />}
    </div>
  );
}
