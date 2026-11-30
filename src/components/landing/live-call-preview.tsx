"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarCheck, MessageSquareText, PhoneIncoming } from "lucide-react";
import { useEffect, useState } from "react";

const SCRIPT = [
  { who: "agent", text: "Thanks for calling Bright Smile Dental, this is Ava. How can I help?" },
  { who: "caller", text: "Hi, I chipped a tooth. Can I get in this week?" },
  { who: "tool", text: "Checked the calendar" },
  { who: "agent", text: "I'm sorry! I have tomorrow at 9 AM or Tuesday at 2:30 PM. Which works?" },
  { who: "caller", text: "Tuesday at 2:30, please. I'm Emily Johnson." },
  { who: "tool", text: "Booked an appointment" },
  { who: "agent", text: "You're all set for Tuesday at 2:30. I've texted you a confirmation." },
] as const;

const STEP_MS = 1700;

export function LiveCallPreview() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? SCRIPT.length + 1 : 0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setStep((s) => (s >= SCRIPT.length + 3 ? 0 : s + 1)), STEP_MS);
    return () => clearInterval(id);
  }, [reduce]);

  const visible = SCRIPT.slice(0, Math.min(step, SCRIPT.length));
  const booked = step > 5;
  const done = step > SCRIPT.length;

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 -z-10 rounded-[32px] bg-gradient-to-br from-brand/15 via-fuchsia-300/10 to-amber-200/30 blur-2xl" />
      <div className="card overflow-hidden" style={{ boxShadow: "var(--shadow-lift)" }}>
        <div className="flex items-center gap-3 border-b border-line bg-surface-2/60 px-4 py-3">
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
            <span className="absolute inset-0 animate-ring rounded-full bg-emerald-500" />
            <PhoneIncoming className="relative h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Incoming call · (512) 555-0134</p>
            <p className="text-xs text-muted">9:42 PM · office closed · answered by AI in 2s</p>
          </div>
          <span className="ml-auto rounded-full bg-money-soft px-2 py-0.5 text-[11px] font-semibold text-money">LIVE</span>
        </div>

        <div className="h-[292px] space-y-2.5 overflow-hidden px-4 py-4" aria-live="off">
          <AnimatePresence initial={false}>
            {visible.map((line, i) =>
              line.who === "tool" ? (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-center"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-ink">
                    <CalendarCheck className="h-3 w-3" aria-hidden /> {line.text}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className={line.who === "caller" ? "flex justify-end" : "flex"}
                >
                  <p
                    className={
                      line.who === "caller"
                        ? "max-w-[80%] rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-[13px] leading-snug text-white"
                        : "max-w-[80%] rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2 text-[13px] leading-snug"
                    }
                  >
                    {line.text}
                  </p>
                </motion.div>
              ),
            )}
          </AnimatePresence>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-line bg-surface-2/40 p-3">
          <div className={`rounded-xl border px-3 py-2 transition-all duration-500 ${booked ? "border-brand/30 bg-brand-soft" : "border-line bg-surface opacity-60"}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Calendar</p>
            <p className="text-[13px] font-semibold">{booked ? "Tue 2:30 PM · Emily J." : "Tue 2:30 PM · open"}</p>
          </div>
          <div className={`rounded-xl border px-3 py-2 transition-all duration-500 ${done ? "border-emerald-200 bg-money-soft" : "border-line bg-surface opacity-60"}`}>
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
              <MessageSquareText className="h-3 w-3" aria-hidden /> SMS sent
            </p>
            <p className="text-[13px] font-semibold">{done ? "Confirmation ✓" : "Pending"}</p>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {done && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className="absolute -bottom-5 -left-4 rounded-2xl border border-emerald-200 bg-surface px-4 py-2.5 shadow-lg sm:-left-10"
          >
            <p className="text-xs text-muted">Booked while you were closed</p>
            <p className="text-lg font-bold text-money tabular">+$175</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
