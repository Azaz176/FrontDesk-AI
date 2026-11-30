import type { Business, Weekday } from "./types";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Wall-clock date, weekday and minute-of-day for a timestamp in the business time zone. */
export function localNow(timeZone: string, ts = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, weekday: weekdayOf(date), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function weekdayOf(date: string): Weekday {
  return new Date(`${date}T12:00:00Z`).getUTCDay() as Weekday;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T12:00:00Z`).getTime());
}

export function dateLabel(date: string, withYear = false): string {
  const d = new Date(`${date}T12:00:00Z`);
  const base = `${DAY_NAMES[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return withYear ? `${base}, ${d.getUTCFullYear()}` : base;
}

export function shortDateLabel(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${DAY_NAMES[d.getUTCDay()].slice(0, 3)} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`;
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function timeLabel(time: string): string {
  const mins = toMinutes(time);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function hoursFor(business: Business, date: string): [number, number] | null {
  return business.hours[weekdayOf(date)] ?? null;
}

export function isOpenNow(business: Business, ts = Date.now()): boolean {
  const now = localNow(business.timeZone, ts);
  const hours = business.hours[now.weekday];
  return !!hours && now.minutes >= hours[0] * 60 && now.minutes < hours[1] * 60;
}

export function hoursSummary(business: Business): string {
  return ([1, 2, 3, 4, 5, 6, 0] as Weekday[])
    .map((d) => {
      const h = business.hours[d];
      return `${DAY_NAMES[d]}: ${h ? `${timeLabel(fromMinutes(h[0] * 60))} to ${timeLabel(fromMinutes(h[1] * 60))}` : "closed"}`;
    })
    .join("; ");
}

/** The next `count` calendar days, used to ground relative dates ("next Tuesday") for the model. */
export function upcomingDays(business: Business, count = 14, ts = Date.now()) {
  const today = localNow(business.timeZone, ts).date;
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i);
    return { date, label: dateLabel(date), hours: hoursFor(business, date) };
  });
}
