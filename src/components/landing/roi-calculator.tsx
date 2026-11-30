"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usd } from "@/lib/format";

interface SliderProps {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (n: number) => string;
  onChange: (n: number) => void;
}

function Slider({ label, hint, value, min, max, step, format, onChange }: SliderProps) {
  const id = useId();
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="text-sm font-bold tabular text-brand-ink">
          {format(value)}
        </output>
      </div>
      <p className="mb-2 text-xs text-muted">{hint}</p>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full accent-[var(--brand)]"
        style={{ background: `linear-gradient(to right, var(--brand) ${fill}%, var(--line) ${fill}%)` }}
      />
    </div>
  );
}

const WEEKS_PER_MONTH = 4.33;
const MINUTES_PER_CALL = 4;

export function RoiCalculator() {
  const [calls, setCalls] = useState(150);
  const [missed, setMissed] = useState(28);
  const [value, setValue] = useState(250);
  const [convert, setConvert] = useState(35);

  const monthlyCalls = calls * WEEKS_PER_MONTH;
  const missedCalls = monthlyCalls * (missed / 100);
  const recoveredBookings = missedCalls * (convert / 100);
  const monthly = recoveredBookings * value;
  const hours = (monthlyCalls * MINUTES_PER_CALL) / 60;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
      <div className="card space-y-6 p-6 sm:p-8">
        <Slider label="Calls per week" hint="Phone calls and website chats combined" value={calls} min={20} max={800} step={10} format={(n) => `${n}`} onChange={setCalls} />
        <Slider label="Calls you miss today" hint="Industry studies estimate 25–60% for small service businesses" value={missed} min={5} max={60} step={1} format={(n) => `${n}%`} onChange={setMissed} />
        <Slider label="Average value of a new customer" hint="First visit or job, not lifetime value" value={value} min={50} max={2000} step={25} format={(n) => usd(n)} onChange={setValue} />
        <Slider label="Missed callers the AI turns into bookings" hint="Conservative: many missed callers only had a question" value={convert} min={10} max={80} step={5} format={(n) => `${n}%`} onChange={setConvert} />
      </div>

      <div className="relative overflow-hidden rounded-[var(--radius)] bg-ink p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand/40 blur-3xl" aria-hidden />
        <div className="relative space-y-6">
          <div>
            <p className="text-sm font-medium text-white/70">Revenue you could recover each month</p>
            <p className="mt-1 text-5xl font-bold tracking-tight tabular sm:text-6xl">{usd(monthly)}</p>
            <p className="mt-1 text-sm text-white/70 tabular">{usd(monthly * 12)} a year</p>
          </div>
          <dl className="grid grid-cols-2 gap-4 border-t border-white/15 pt-5 text-sm">
            <div>
              <dt className="text-white/70">Missed calls answered</dt>
              <dd className="text-xl font-bold tabular">{Math.round(missedCalls)}/mo</dd>
            </div>
            <div>
              <dt className="text-white/70">Extra bookings</dt>
              <dd className="text-xl font-bold tabular">{Math.round(recoveredBookings)}/mo</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-white/70">Front-desk time freed up</dt>
              <dd className="text-xl font-bold tabular">~{Math.round(hours)} hours/mo</dd>
            </div>
          </dl>
          <Link
            href="/demo"
            className="inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-brand-soft"
          >
            Hear it answer a call →
          </Link>
          <p className="text-[11px] leading-relaxed text-white/55">
            Estimate only: calls × {WEEKS_PER_MONTH} weeks × missed rate × conversion × customer value. Assumes ~{MINUTES_PER_CALL} minutes of
            staff time per call. Your results will vary.
          </p>
        </div>
      </div>
    </div>
  );
}
