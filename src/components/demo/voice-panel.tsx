"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Mic, MicOff, Phone, PhoneOff, SendHorizontal, TriangleAlert, Wrench } from "lucide-react";
import { useVoiceCall, type CallItem } from "@/lib/client/use-voice-call";
import type { Business } from "@/lib/frontdesk/types";
import { clock, cx, usd } from "@/lib/format";
import { OutcomeBadge } from "@/components/outcome-badge";

function Orb({ business, active, speaking, level }: { business: Business; active: boolean; speaking: boolean; level: number }) {
  const scale = active ? (speaking ? 1.08 : 1 + Math.min(level * 3, 0.12)) : 1;
  return (
    <div className="relative mx-auto h-28 w-28">
      {active && (
        <>
          <span className="absolute inset-0 animate-ring rounded-full" style={{ background: business.brand.color }} />
          {speaking && <span className="absolute inset-0 animate-ring rounded-full [animation-delay:0.7s]" style={{ background: business.brand.color }} />}
        </>
      )}
      <div
        className="relative flex h-full w-full items-center justify-center rounded-full text-4xl font-bold text-white shadow-xl transition-transform duration-150"
        style={{ background: `radial-gradient(circle at 30% 25%, color-mix(in srgb, ${business.brand.color} 55%, white), ${business.brand.color} 55%, ${business.brand.ink})`, transform: `scale(${scale})` }}
      >
        {business.receptionistName[0]}
      </div>
    </div>
  );
}

function ToolChip({ item }: { item: CallItem }) {
  const tool = item.tool!;
  const failed = tool.status === "done" && tool.ok === false;
  return (
    <div className="flex justify-center">
      <span
        className={cx(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
          failed ? "border-amber-200 bg-warn-soft text-warn" : "border-line bg-surface-2 text-ink",
        )}
      >
        {tool.status === "running" ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        ) : failed ? (
          <TriangleAlert className="h-3 w-3" aria-hidden />
        ) : (
          <CheckCircle2 className="h-3 w-3 text-money" aria-hidden />
        )}
        {tool.status === "running" ? `${item.text}…` : failed ? `${item.text}: retrying` : item.text}
      </span>
    </div>
  );
}

export function VoicePanel({
  business,
  sandboxId,
  onActivity,
}: {
  business: Business;
  sandboxId: string | null;
  onActivity: () => void;
}) {
  const call = useVoiceCall({ businessId: business.id, sandboxId, onActivity });
  const [typed, setTyped] = useState("");
  const captions = useRef<HTMLDivElement>(null);
  const live = call.status === "live";
  const busy = call.status === "connecting" || call.status === "ending";

  useEffect(() => {
    captions.current?.scrollTo({ top: captions.current.scrollHeight, behavior: "smooth" });
  }, [call.items]);

  const say = (text: string) => {
    if (call.sendText(text)) setTyped("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-6 text-center">
        <Orb business={business} active={live} speaking={call.agentSpeaking} level={call.micLevel} />
        <p className="mt-4 text-lg font-semibold">{business.receptionistName}</p>
        <p className="text-sm text-muted">AI receptionist · {business.name}</p>
        <p className="mt-2 min-h-5 text-sm font-medium" aria-live="polite">
          {call.status === "connecting" && <span className="text-muted">{call.stage ?? "Connecting…"}</span>}
          {live && (
            <span className={call.agentSpeaking ? "" : "text-money"} style={call.agentSpeaking ? { color: business.brand.color } : undefined}>
              {call.agentSpeaking ? `${business.receptionistName} is speaking · talk anytime to interrupt` : call.muted ? "Muted" : "Listening…"}
              <span className="ml-2 tabular text-muted">
                {clock(call.elapsed)} / {clock(call.maxSeconds)}
              </span>
            </span>
          )}
          {call.status === "ending" && <span className="text-muted">Hanging up and writing call notes…</span>}
        </p>
      </div>

      {(live || call.status === "ending" || (call.status === "ended" && call.items.length > 0)) && (
        <div ref={captions} className="scrollbar-thin mx-4 min-h-0 flex-1 space-y-2 overflow-y-auto rounded-xl bg-surface-2/60 p-3" aria-label="Live captions">
          {call.items.length === 0 && <p className="py-4 text-center text-xs text-muted">Live captions will appear here.</p>}
          {call.items.map((item) =>
            item.kind === "tool" ? (
              <ToolChip key={item.id} item={item} />
            ) : (
              <div key={item.id} className={item.kind === "caller" ? "flex justify-end" : "flex"}>
                <p
                  className={cx(
                    "max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] leading-snug",
                    item.kind === "caller" ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-surface shadow-sm",
                  )}
                >
                  {item.text}
                </p>
              </div>
            ),
          )}
        </div>
      )}

      {call.error && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-warn-soft p-3 text-sm text-warn" role="alert">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{call.error}</span>
        </div>
      )}

      {call.status === "ended" && call.summary && (
        <div className="mx-4 mt-3 rounded-xl border border-line bg-surface p-4 shadow-sm">
          <div className="mb-2 flex items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">AI call notes</p>
            {call.summary.outcome && <OutcomeBadge outcome={call.summary.outcome} />}
            <span className="ml-auto text-xs tabular text-muted">{clock(call.summary.durationSec)}</span>
          </div>
          <p className="text-sm leading-relaxed">{call.summary.summary}</p>
          {call.summary.followUp && <p className="mt-2 text-xs text-muted">Follow-up: {call.summary.followUp}</p>}
          <div className="mt-3 flex items-center justify-between">
            {call.summary.valueUsd > 0 ? <span className="text-sm font-bold text-money tabular">+{usd(call.summary.valueUsd)} booked</span> : <span />}
            <Link href={`/dashboard?business=${business.id}`} className="text-sm font-semibold hover:underline" style={{ color: business.brand.color }}>
              Open the owner dashboard →
            </Link>
          </div>
        </div>
      )}

      <div className="mt-auto space-y-3 p-4">
        {live && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              say(typed);
            }}
            className="flex gap-2"
          >
            <label htmlFor="type-instead" className="sr-only">
              Type instead of speaking
            </label>
            <input
              id="type-instead"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={500}
              placeholder="Type instead of speaking…"
              className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-sm outline-none focus:border-ink"
            />
            <button type="submit" aria-label="Send" className="rounded-full bg-surface-2 p-2.5 text-ink transition hover:bg-line">
              <SendHorizontal className="h-4 w-4" aria-hidden />
            </button>
          </form>
        )}

        <div className="flex items-center justify-center gap-3">
          {live || call.status === "ending" ? (
            <>
              <button
                onClick={call.toggleMute}
                disabled={!live}
                aria-pressed={call.muted}
                className={cx(
                  "inline-flex h-12 w-12 items-center justify-center rounded-full border transition",
                  call.muted ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink",
                )}
                aria-label={call.muted ? "Unmute microphone" : "Mute microphone"}
              >
                {call.muted ? <MicOff className="h-5 w-5" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
              </button>
              <button
                onClick={call.hangUp}
                disabled={call.status === "ending"}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-red-600 px-6 font-semibold text-white shadow-lg shadow-red-600/25 transition hover:bg-red-700 disabled:opacity-60"
              >
                {call.status === "ending" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <PhoneOff className="h-5 w-5" aria-hidden />}
                End call
              </button>
            </>
          ) : (
            <button
              onClick={() => void call.start()}
              disabled={busy || !sandboxId}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-600 px-7 font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Phone className="h-5 w-5" aria-hidden />}
              {call.status === "ended" || call.status === "error" ? "Call again" : `Call ${business.receptionistName}`}
            </button>
          )}
        </div>
        {!live && call.status !== "ending" && (
          <p className="text-center text-xs text-muted">Uses your microphone. Headphones give the best experience. Calls end after 5 minutes.</p>
        )}
      </div>

      <div className="border-t border-line px-4 py-3">
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
          <Wrench className="h-3 w-3" aria-hidden /> {live ? "Tap to say" : "Things to try saying"}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {business.suggestedPrompts.map((p) => (
            <button
              key={p.label}
              onClick={() => say(p.text)}
              disabled={!live}
              title={p.text}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition enabled:hover:border-ink disabled:cursor-default"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
