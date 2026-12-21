"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CalendarCheck, CalendarX, CheckCircle2, Clock, Loader2, MessageSquareText, SendHorizontal, Siren, TriangleAlert } from "lucide-react";
import { TOOL_LABELS, type ToolName } from "@/lib/frontdesk/tools-labels";
import type { Business } from "@/lib/frontdesk/types";
import { cx } from "@/lib/format";

type Slot = { time: string; label: string };
type Output = Record<string, unknown> & { ok?: boolean; error?: string };

interface ToolPartLike {
  type: string;
  state: string;
  input?: Record<string, unknown>;
  output?: Output;
  errorText?: string;
}

function SlotButtons({ slots, dateLabel, color, onPick, disabled }: { slots: Slot[]; dateLabel: string; color: string; onPick: (t: string) => void; disabled: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {slots.map((s) => (
        <button
          key={s.time}
          disabled={disabled}
          onClick={() => onPick(`${s.label} on ${dateLabel} works for me.`)}
          className="rounded-lg border bg-surface px-2.5 py-1.5 text-xs font-semibold transition enabled:hover:text-white disabled:opacity-50"
          style={{ borderColor: color, color }}
          onMouseEnter={(e) => !disabled && (e.currentTarget.style.background = color)}
          onMouseLeave={(e) => (e.currentTarget.style.background = "")}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

function ToolCard({ part, color, onPick, busy }: { part: ToolPartLike; color: string; onPick: (text: string) => void; busy: boolean }) {
  const name = part.type.slice(5) as ToolName;
  const label = TOOL_LABELS[name] ?? name;
  const out = part.output;

  if (part.state !== "output-available" && part.state !== "output-error") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> {label}…
      </span>
    );
  }
  if (part.state === "output-error" || !out?.ok) {
    if (out?.needsConfirmation) return null;
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-warn-soft px-2.5 py-1 text-[11px] font-semibold text-warn">
        <TriangleAlert className="h-3 w-3" aria-hidden /> {label}: couldn&apos;t complete, retrying
      </span>
    );
  }

  switch (name) {
    case "check_availability": {
      const slots = (out.slots as Slot[] | undefined) ?? [];
      const alternatives = (out.alternatives as { dateLabel: string; slots: Slot[] }[] | undefined) ?? [];
      return (
        <div className="w-full space-y-2 rounded-xl border border-line bg-surface p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden /> {String(out.service)} · {String(out.dateLabel)}
          </p>
          {out.available ? (
            <SlotButtons slots={slots} dateLabel={String(out.dateLabel)} color={color} onPick={onPick} disabled={busy} />
          ) : (
            <>
              <p className="text-xs text-muted">{String(out.reason ?? "No openings.")}</p>
              {alternatives.map((alt) => (
                <div key={alt.dateLabel} className="space-y-1">
                  <p className="text-[11px] font-semibold text-muted">{alt.dateLabel}</p>
                  <SlotButtons slots={alt.slots} dateLabel={alt.dateLabel} color={color} onPick={onPick} disabled={busy} />
                </div>
              ))}
            </>
          )}
        </div>
      );
    }
    case "book_appointment":
    case "reschedule_appointment":
      return (
        <div className="w-full rounded-xl border p-3 text-white shadow-md" style={{ background: color, borderColor: color }}>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
            <CalendarCheck className="h-3.5 w-3.5" aria-hidden /> {name === "book_appointment" ? "Appointment confirmed" : "Appointment moved"}
          </p>
          <p className="mt-1 font-semibold">{String(out.service)}</p>
          <p className="text-sm">
            {String(out.dateLabel)} · {String(out.timeLabel)}
          </p>
          <p className="mt-2 flex items-center justify-between text-xs text-white/85">
            <span>
              Code <span className="font-mono font-bold text-white">{String(out.confirmationCode)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageSquareText className="h-3 w-3" aria-hidden /> Text sent
            </span>
          </p>
        </div>
      );
    case "cancel_appointment":
      return (
        <div className="w-full rounded-xl border border-line bg-surface-2 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <CalendarX className="h-3.5 w-3.5" aria-hidden /> Appointment cancelled
          </p>
          <p className="mt-1 text-sm font-semibold">
            {String(out.service)} · {String(out.dateLabel)}
          </p>
        </div>
      );
    case "transfer_to_human":
    case "take_message":
      return (
        <div className={cx("w-full rounded-xl border p-3", name === "transfer_to_human" ? "border-amber-200 bg-warn-soft" : "border-line bg-surface")}>
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            {name === "transfer_to_human" ? <Siren className="h-3.5 w-3.5 text-warn" aria-hidden /> : <MessageSquareText className="h-3.5 w-3.5 text-muted" aria-hidden />}
            {name === "transfer_to_human" ? "Team member alerted" : "Message sent to the team"}
          </p>
          <p className="mt-1 text-xs text-muted">{name === "transfer_to_human" ? "Shown in the team inbox with a summary" : String(out.promise ?? "")}</p>
        </div>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
          <CheckCircle2 className="h-3 w-3 text-money" aria-hidden /> {label}
        </span>
      );
  }
}

function Message({ message, color, onPick, busy }: { message: UIMessage; color: string; onPick: (text: string) => void; busy: boolean }) {
  const mine = message.role === "user";
  // Several availability checks in one reply are merged into a single "open times" card.
  const availability = message.parts.filter(
    (p) => p.type === "tool-check_availability" && (p as unknown as ToolPartLike).state === "output-available" && (p as unknown as ToolPartLike).output?.ok,
  ) as unknown as ToolPartLike[];
  const firstAvailability = message.parts.findIndex((p) => p.type === "tool-check_availability");
  return (
    <div className={cx("flex flex-col gap-1.5", mine ? "items-end" : "items-start")}>
      {message.parts.map((part, i) => {
        if (part.type === "text") {
          if (!part.text.trim()) return null;
          return mine ? (
            <p key={i} className="max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2 text-sm text-white" style={{ background: color }}>
              {part.text}
            </p>
          ) : (
            <div key={i} className="prose-chat max-w-[90%] rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2 text-sm leading-relaxed">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown>
            </div>
          );
        }
        if (part.type === "tool-check_availability" && availability.length > 1) {
          const pending = (part as unknown as ToolPartLike).state !== "output-available";
          if (i !== firstAvailability && !pending) return null;
          return (
            <div key={i} className="w-full max-w-[90%]">
              {pending ? <ToolCard part={part as unknown as ToolPartLike} color={color} onPick={onPick} busy={busy} /> : <OpenTimes parts={availability} color={color} onPick={onPick} busy={busy} />}
            </div>
          );
        }
        if (part.type.startsWith("tool-")) {
          return (
            <div key={i} className="max-w-[90%]">
              <ToolCard part={part as unknown as ToolPartLike} color={color} onPick={onPick} busy={busy} />
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}

/** Merges multiple availability results (and their alternatives) into one list of days. */
function OpenTimes({ parts, color, onPick, busy }: { parts: ToolPartLike[]; color: string; onPick: (text: string) => void; busy: boolean }) {
  const days = new Map<string, { dateLabel: string; slots: Slot[] }>();
  const add = (date: string, dateLabel: string, slots: Slot[]) => {
    if (!slots.length) return;
    const existing = days.get(date);
    if (!existing || slots.length > existing.slots.length) days.set(date, { dateLabel, slots });
  };
  for (const p of parts) {
    const out = p.output!;
    if (out.available) add(String(out.date), String(out.dateLabel), (out.slots as Slot[]) ?? []);
    for (const alt of (out.alternatives as { date: string; dateLabel: string; slots: Slot[] }[] | undefined) ?? []) add(alt.date, alt.dateLabel, alt.slots);
  }
  const sorted = [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(0, 4);
  return (
    <div className="space-y-2.5 rounded-xl border border-line bg-surface p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <Clock className="h-3.5 w-3.5" aria-hidden /> {String(parts[0].output?.service)} · open times
      </p>
      {sorted.length ? (
        sorted.map(([date, d]) => (
          <div key={date} className="space-y-1">
            <p className="text-[11px] font-semibold text-muted">{d.dateLabel}</p>
            <SlotButtons slots={d.slots} dateLabel={d.dateLabel} color={color} onPick={onPick} disabled={busy} />
          </div>
        ))
      ) : (
        <p className="text-xs text-muted">No openings on those days.</p>
      )}
    </div>
  );
}

export function ChatPanel({ business, sandboxId, onActivity }: { business: Business; sandboxId: string | null; onActivity: () => void }) {
  const [input, setInput] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, status, error, clearError } = useChat({
    onFinish: () => onActivity(),
  });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  // Refresh the business view as soon as a booking-type tool finishes, not only at the end.
  const lastToolDone = messages
    .at(-1)
    ?.parts.filter((p) => p.type.startsWith("tool-") && (p as unknown as ToolPartLike).state === "output-available").length;
  useEffect(() => {
    if (lastToolDone) onActivity();
  }, [lastToolDone, onActivity]);

  const send = (text: string) => {
    if (!text.trim() || busy || !sandboxId) return;
    if (error) clearError();
    void sendMessage({ text: text.trim() }, { body: { businessId: business.id, sandboxId } });
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: business.brand.color }}>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 font-bold">{business.receptionistName[0]}</span>
        <div>
          <p className="text-sm font-semibold">{business.name}</p>
          <p className="flex items-center gap-1.5 text-xs text-white/80">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> {business.receptionistName} · replies instantly
          </p>
        </div>
      </div>

      <div ref={scroller} className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        <div className="flex">
          <p className="max-w-[90%] rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2 text-sm">
            {business.greeting.replace("Thanks for calling", "Welcome to").replace("Hi, thanks for calling", "Hi, welcome to")}
          </p>
        </div>
        {messages.map((m) => (
          <Message key={m.id} message={m} color={business.brand.color} onPick={send} busy={busy} />
        ))}
        {status === "submitted" && (
          <div className="flex gap-1 px-1" aria-label="Typing">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-line-strong" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        )}
        {error && (
          <p className="rounded-xl border border-amber-200 bg-warn-soft p-3 text-sm text-warn" role="alert">
            {error.message || "Something went wrong. Please try again."}
          </p>
        )}
      </div>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {business.suggestedPrompts.map((p) => (
            <button
              key={p.label}
              onClick={() => send(p.text)}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium transition hover:border-ink"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 border-t border-line p-3"
      >
        <label htmlFor="chat-input" className="sr-only">
          Message {business.name}
        </label>
        <input
          id="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          placeholder="Ask a question or book an appointment…"
          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-sm outline-none focus:border-ink"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send message"
          className="rounded-full p-2.5 text-white transition disabled:opacity-40"
          style={{ background: business.brand.color }}
        >
          <SendHorizontal className="h-4 w-4" aria-hidden />
        </button>
      </form>
    </div>
  );
}
