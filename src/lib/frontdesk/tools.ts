import { z } from "zod";
import { confirmationCode } from "./seed";
import { addDays, dateLabel, fromMinutes, hoursFor, isIsoDate, localNow, timeLabel, toMinutes } from "./time";
import { TOOL_LABELS, type ToolName } from "./tools-labels";
import type { Appointment, Business, Conversation, Sandbox, Service } from "./types";

export interface ToolContext {
  business: Business;
  box: Sandbox;
  conversation: Conversation;
}

export type ToolResult = Record<string, unknown> & { ok: boolean };

const MAX_DAYS_AHEAD = 30;
const LEAD_TIME_MIN = 60;

const digits = (phone: string) => phone.replace(/\D/g, "").slice(-10);
const formatPhone = (phone: string) => {
  const d = digits(phone);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : phone;
};
const isWindowed = (business: Business) => business.id === "hvac";
const slotStep = (business: Business) => (isWindowed(business) ? 120 : 30);
const slotDuration = (business: Business, service: Service) => (isWindowed(business) ? 120 : service.durationMin);

export function slotLabel(business: Business, time: string) {
  if (!isWindowed(business)) return timeLabel(time);
  return `${timeLabel(time)} to ${timeLabel(fromMinutes(toMinutes(time) + 120))}`;
}

function overlaps(a: { start: string; durationMin: number }, start: number, duration: number) {
  const s = toMinutes(a.start);
  return s < start + duration && start < s + a.durationMin;
}

function freeSlots(ctx: ToolContext, service: Service, date: string, ignoreId?: string): string[] {
  const { business, box } = ctx;
  const hours = hoursFor(business, date);
  if (!hours) return [];
  const now = localNow(business.timeZone);
  const duration = slotDuration(business, service);
  const booked = box.appointments.filter((a) => a.date === date && a.status === "booked" && a.id !== ignoreId);
  const slots: string[] = [];
  for (let t = hours[0] * 60; t + duration <= hours[1] * 60; t += slotStep(business)) {
    if (date === now.date && t < now.minutes + LEAD_TIME_MIN) continue;
    if (booked.some((a) => overlaps(a, t, duration))) continue;
    slots.push(fromMinutes(t));
  }
  return slots;
}

/** Picks a few well-spread options; reading 14 times aloud is a bad phone experience. */
function spread<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(items[Math.round((i * (items.length - 1)) / (max - 1))]);
  return [...new Set(out)];
}

function validateDate(business: Business, date: string): string | null {
  if (!isIsoDate(date)) return "Date must be in YYYY-MM-DD format.";
  const today = localNow(business.timeZone).date;
  if (date < today) return "That date is in the past.";
  if (date > addDays(today, MAX_DAYS_AHEAD)) return `Bookings open up to ${MAX_DAYS_AHEAD} days ahead.`;
  return null;
}

function sendSms(ctx: ToolContext, to: string, body: string) {
  ctx.box.messages.unshift({ id: crypto.randomUUID(), kind: "sms", to: formatPhone(to), body, at: Date.now() });
  if (ctx.box.messages.length > 30) ctx.box.messages.length = 30;
}

function describe(ctx: ToolContext, a: Appointment) {
  const service = ctx.business.services.find((s) => s.id === a.serviceId);
  return {
    confirmationCode: a.code,
    service: service?.name ?? a.serviceId,
    date: a.date,
    dateLabel: dateLabel(a.date),
    time: a.start,
    timeLabel: slotLabel(ctx.business, a.start),
    customerName: a.customerName,
  };
}

/** Finds an active appointment by confirmation code, or by phone when it matches exactly one upcoming booking. */
function findByCode(ctx: ToolContext, codeOrPhone: string) {
  const byCode = ctx.box.appointments.find((a) => a.code.toUpperCase() === codeOrPhone.trim().toUpperCase() && a.status === "booked");
  if (byCode) return byCode;
  const phone = digits(codeOrPhone);
  if (phone.length < 10) return undefined;
  const today = localNow(ctx.business.timeZone).date;
  const matches = ctx.box.appointments.filter((a) => a.status === "booked" && digits(a.phone) === phone && a.date >= today);
  return matches.length === 1 ? matches[0] : undefined;
}

const STOP = new Set(["the", "a", "an", "do", "you", "your", "is", "are", "what", "how", "much", "i", "my", "we", "can", "for", "of", "to", "and", "or", "it", "in", "on", "have", "any", "me", "there", "does", "with", "about"]);
// Words too generic to prove a knowledge entry is relevant on their own (e.g. "do you OFFER botox").
const GENERIC = new Set(["offer", "sell", "plan", "time", "when", "cost", "pay", "fee", "today", "now", "area", "service", "price", "test", "first time", "late", "credit", "make", "far", "come out", "how long", "covered", "text", "special", "deal"]);
// Matches at a word start so "arrive" also matches "arrives" and "kid" matches "kids", but "offer" won't match "coffee".
const hasWord = (text: string, phrase: string) => new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);

function businessInfo(ctx: ToolContext, question: string): ToolResult {
  const { business } = ctx;
  const q = question.toLowerCase();
  const words = q.split(/[^a-z0-9']+/).filter((w) => w.length > 2 && !STOP.has(w));
  const scored = business.knowledge
    .map((k) => {
      const hits = k.keywords.filter((kw) => hasWord(q, kw));
      const specificHits = hits.filter((kw) => !GENERIC.has(kw)).length + (hasWord(q, k.topic.toLowerCase()) ? 1 : 0);
      return { k, specificHits, score: specificHits * 2 + hits.length };
    })
    .filter((x) => x.specificHits > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => ({ topic: x.k.topic, answer: x.k.answer }));
  const genericWords = new Set(["service", "services", "offer", "price", "prices", "cost", "menu", "available", "provide"]);
  const matchedServices = business.services.filter((s) => {
    const name = `${s.name} ${s.id} ${s.description}`.toLowerCase();
    return words.some((w) => !genericWords.has(w) && name.includes(w));
  });
  const asksForMenu = /price|cost|how much|services|what do you (offer|do)|menu/.test(q);
  const services = (matchedServices.length ? matchedServices : asksForMenu ? business.services : [])
    .slice(0, 5)
    .map((s) => ({ service: s.name, price: s.priceLabel, duration: `${s.durationMin} minutes`, about: s.description }));
  const staff = /who|doctor|dentist|stylist|technician|tech|staff|team|dr\.?/.test(q) ? business.staff : undefined;
  const contact = /phone|number|call|address|where|location/.test(q) ? { address: business.address, phone: business.phone } : undefined;

  // A specific answer exists only if a knowledge entry or a named service matched (not just the generic menu).
  const specific = scored.length > 0 || matchedServices.length > 0 || !!staff || !!contact || (asksForMenu && words.every((w) => genericWords.has(w) || w === "much"));
  if (!specific) {
    ctx.box.gaps.unshift({ question: question.slice(0, 200), at: Date.now() });
    if (ctx.box.gaps.length > 30) ctx.box.gaps.length = 30;
    return {
      ok: true,
      found: false,
      servicesWeOffer: business.services.map((s) => s.name),
      instruction: "The exact answer isn't in the knowledge base. You may mention what the business does offer, but don't guess about the specific question. Offer to take a message so the team can follow up.",
    };
  }
  return { ok: true, found: true, results: scored, services, staff, contact };
}

export function buildToolSpecs(business: Business) {
  const serviceIds = business.services.map((s) => s.id) as [string, ...string[]];
  const serviceId = z.enum(serviceIds).describe(`Service ID. One of: ${business.services.map((s) => `${s.id} (${s.name})`).join(", ")}`);
  const date = z.string().describe("Date in YYYY-MM-DD format, resolved from the calendar in your instructions");
  const time = z.string().regex(/^\d{2}:\d{2}$/).describe("Start time in 24h HH:MM, exactly as returned by check_availability");
  const phone = z.string().min(7).max(25).describe("Caller's phone number");

  return {
    get_business_info: {
      description: "Look up facts about the business: services and prices, insurance, payment, hours, location, policies, staff. Always use this before answering a factual question; never guess.",
      schema: z.object({ question: z.string().min(2).max(300).describe("The caller's question, in their words") }),
    },
    check_availability: {
      description: "Find open appointment times for a service on a date. Use before offering any time.",
      schema: z.object({
        serviceId,
        date,
        timeOfDay: z.enum(["any", "morning", "afternoon", "evening"]).optional().describe("Preferred part of the day"),
      }),
    },
    book_appointment: {
      description: "Book an appointment after the caller has confirmed the service, date, time, full name and phone number. Sends an SMS confirmation.",
      schema: z.object({
        serviceId,
        date,
        time,
        customerName: z.string().min(2).max(80).describe("Caller's full name"),
        phone,
        notes: z.string().max(300).optional().describe("Short notes for the team, e.g. symptoms or the stylist they asked for"),
      }),
    },
    find_appointment: {
      description: "Find a caller's upcoming appointments by phone number.",
      schema: z.object({ phone }),
    },
    reschedule_appointment: {
      description: "Move an existing appointment to a new date/time. Check availability first.",
      schema: z.object({ confirmationCode: z.string().min(3).max(25).describe("Confirmation code from find_appointment (or the caller's phone number)"), date, time }),
    },
    cancel_appointment: {
      description: "Cancel an existing appointment after the caller confirms.",
      schema: z.object({ confirmationCode: z.string().min(3).max(25).describe("Confirmation code from find_appointment (or the caller's phone number)"), reason: z.string().max(200).optional() }),
    },
    take_message: {
      description: "Leave a message for the team to call back, e.g. for quotes, questions you can't answer, or requests outside booking.",
      schema: z.object({
        name: z.string().min(2).max(80),
        phone,
        kind: z.enum(["callback", "quote"]),
        message: z.string().min(3).max(500).describe("What the caller needs, in one or two sentences"),
      }),
    },
    transfer_to_human: {
      description: "Hand the conversation to a staff member: for emergencies, upset callers, or when the caller asks for a person.",
      schema: z.object({
        urgency: z.enum(["emergency", "high", "normal"]),
        reason: z.string().min(3).max(300),
        phone: z.string().max(25).optional(),
      }),
    },
  };
}

export type ToolSpecs = ReturnType<typeof buildToolSpecs>;
export { TOOL_LABELS, type ToolName };

/**
 * Deterministic safety net: if the caller describes an emergency (per-business patterns), staff are alerted
 * immediately, independent of whether the model calls transfer_to_human. Returns true if a new alert was raised.
 */
export function autoEscalate(ctx: ToolContext, callerText: string): boolean {
  const match = ctx.business.emergencyPatterns.find((p) => new RegExp(p.pattern, "i").test(callerText));
  if (!match) return false;
  ctx.conversation.safetyMessage ??= match.say;
  const already = ctx.box.tickets.some((t) => t.conversationId === ctx.conversation.id && t.kind === "transfer" && Date.now() - t.at < 10 * 60_000);
  if (already) return false;
  const summary = `Safety alert (automatic): caller said "${callerText.trim().slice(0, 140)}"`;
  ctx.box.tickets.unshift({ id: crypto.randomUUID(), kind: "transfer", urgency: "emergency", summary, at: Date.now(), conversationId: ctx.conversation.id });
  ctx.conversation.actions.push({ tool: "transfer_to_human", input: { urgency: "emergency", auto: true }, output: { ok: true, transferred: true }, ok: true, at: Date.now() });
  return true;
}

/** Executes a tool against the visitor's sandbox. Never throws: errors are returned so the agent can recover. */
export function runTool(name: string, rawInput: unknown, ctx: ToolContext): ToolResult {
  const specs = buildToolSpecs(ctx.business);
  const spec = specs[name as ToolName];
  if (!spec) return { ok: false, error: `Unknown tool ${name}` };
  const parsed = spec.schema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: `Invalid input: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}` };
  }
  let result: ToolResult;
  try {
    result = execute(name as ToolName, parsed.data as Record<string, string>, ctx);
  } catch (error) {
    console.error("[tool error]", name, error);
    result = { ok: false, error: "The tool failed. Apologize and offer to take a message." };
  }
  ctx.conversation.actions.push({ tool: name, input: parsed.data as Record<string, unknown>, output: result, ok: result.ok, at: Date.now() });
  return result;
}

function execute(name: ToolName, input: Record<string, string>, ctx: ToolContext): ToolResult {
  const { business, box } = ctx;
  const service = business.services.find((s) => s.id === input.serviceId);

  switch (name) {
    case "get_business_info":
      return businessInfo(ctx, input.question);

    case "check_availability": {
      if (!service) return { ok: false, error: "Unknown service." };
      const invalid = validateDate(business, input.date);
      if (invalid) return { ok: false, error: invalid };
      const part = input.timeOfDay ?? "any";
      const inPart = (t: string) => {
        const m = toMinutes(t);
        return part === "any" || (part === "morning" && m < 720) || (part === "afternoon" && m >= 720 && m < 1020) || (part === "evening" && m >= 1020);
      };
      const all = freeSlots(ctx, service, input.date);
      const slots = all.filter(inPart);
      const format = (t: string) => ({ time: t, label: slotLabel(business, t) });
      const base = { service: service.name, price: service.priceLabel, date: input.date, dateLabel: dateLabel(input.date) };
      if (slots.length) {
        // Voice callers can hold about three options in their head; chat shows them as buttons.
        const maxOptions = ctx.conversation.channel === "voice" ? 3 : 4;
        return { ok: true, available: true, ...base, slots: spread(slots, maxOptions).map(format), totalOpen: slots.length };
      }
      const alternatives: { date: string; dateLabel: string; slots: { time: string; label: string }[] }[] = [];
      for (let i = 1; i <= 10 && alternatives.length < 2; i++) {
        const d = addDays(input.date, i);
        if (validateDate(business, d)) break;
        const open = freeSlots(ctx, service, d).filter(inPart);
        if (open.length) alternatives.push({ date: d, dateLabel: dateLabel(d), slots: spread(open, 3).map(format) });
      }
      return {
        ok: true,
        available: false,
        ...base,
        reason: hoursFor(business, input.date) ? (all.length ? `No ${part} openings that day.` : "Fully booked that day.") : "We're closed that day.",
        alternatives,
      };
    }

    case "book_appointment": {
      if (!service) return { ok: false, error: "Unknown service." };
      const invalid = validateDate(business, input.date);
      if (invalid) return { ok: false, error: invalid };
      if (digits(input.phone).length < 10) return { ok: false, error: "Phone number looks incomplete. Ask for the full 10-digit number." };
      if (!freeSlots(ctx, service, input.date).includes(input.time)) {
        return { ok: false, error: "That time is no longer available. Check availability again and offer another time." };
      }
      // Voice: two-step booking enforced in code. A misheard name or number is the classic voice-agent failure,
      // so the first call only returns a read-back; the booking happens on a matching call after the caller replies.
      if (ctx.conversation.channel === "voice") {
        const key = [service.id, input.date, input.time, digits(input.phone), input.customerName.trim().toLowerCase()].join("|");
        const callerTurns = ctx.conversation.transcript.filter((t) => t.role === "caller").length;
        const pending = ctx.conversation.pendingBooking;
        if (!pending || pending.key !== key || callerTurns <= pending.callerTurns) {
          ctx.conversation.pendingBooking = { key, callerTurns };
          return {
            ok: false,
            needsConfirmation: true,
            readBack: `${service.name}, ${dateLabel(input.date)} at ${slotLabel(business, input.time)}, for ${input.customerName.trim()}, phone ${formatPhone(input.phone)}`,
            instruction: "Nothing is booked yet. Say this read-back in one sentence and ask if it's correct. When the caller says yes, call book_appointment again with exactly the same details.",
          };
        }
        ctx.conversation.pendingBooking = undefined;
      }
      const appt: Appointment = {
        id: crypto.randomUUID(),
        code: confirmationCode(),
        serviceId: service.id,
        date: input.date,
        start: input.time,
        durationMin: slotDuration(business, service),
        customerName: input.customerName.trim(),
        phone: formatPhone(input.phone),
        notes: input.notes,
        source: "ai",
        status: "booked",
        createdAt: Date.now(),
      };
      box.appointments.push(appt);
      ctx.conversation.callerName = appt.customerName;
      ctx.conversation.valueUsd += service.price;
      const first = appt.customerName.split(" ")[0];
      sendSms(ctx, appt.phone, `Hi ${first}, you're confirmed at ${business.name}: ${service.name}, ${dateLabel(appt.date)} at ${slotLabel(business, appt.start)}. Code ${appt.code}. Reply C to cancel.`);
      return { ok: true, booked: true, ...describe(ctx, appt), price: service.priceLabel, smsConfirmationSent: true };
    }

    case "find_appointment": {
      const want = digits(input.phone);
      if (want.length < 10) return { ok: false, error: "Ask for the full 10-digit phone number." };
      const today = localNow(business.timeZone).date;
      const found = box.appointments
        .filter((a) => a.status === "booked" && digits(a.phone) === want && a.date >= today)
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
        .map((a) => describe(ctx, a));
      if (found[0]) ctx.conversation.callerName = found[0].customerName;
      return found.length ? { ok: true, found: true, appointments: found } : { ok: true, found: false, note: "No upcoming appointments for that number." };
    }

    case "reschedule_appointment": {
      const appt = findByCode(ctx, input.confirmationCode);
      if (!appt) return { ok: false, error: "No active appointment with that confirmation code. Use find_appointment first." };
      const invalid = validateDate(business, input.date);
      if (invalid) return { ok: false, error: invalid };
      const svc = business.services.find((s) => s.id === appt.serviceId) ?? business.services[0];
      if (!freeSlots(ctx, svc, input.date, appt.id).includes(input.time)) {
        return { ok: false, error: "That time isn't available. Check availability and offer another time." };
      }
      appt.date = input.date;
      appt.start = input.time;
      appt.source = "ai";
      sendSms(ctx, appt.phone, `${business.name}: your ${svc.name} is now ${dateLabel(appt.date)} at ${slotLabel(business, appt.start)}. Code ${appt.code}.`);
      return { ok: true, rescheduled: true, ...describe(ctx, appt), smsConfirmationSent: true };
    }

    case "cancel_appointment": {
      const appt = findByCode(ctx, input.confirmationCode);
      if (!appt) return { ok: false, error: "No active appointment with that confirmation code. Use find_appointment first." };
      appt.status = "cancelled";
      sendSms(ctx, appt.phone, `${business.name}: your appointment on ${dateLabel(appt.date)} has been cancelled. Call ${business.phone} to rebook anytime.`);
      return { ok: true, cancelled: true, ...describe(ctx, appt) };
    }

    case "take_message": {
      box.tickets.unshift({ id: crypto.randomUUID(), kind: input.kind as "callback" | "quote", urgency: "normal", name: input.name, phone: formatPhone(input.phone), summary: input.message, at: Date.now() });
      ctx.conversation.callerName ??= input.name;
      return { ok: true, messageTaken: true, promise: "A team member will call back within one business hour." };
    }

    case "transfer_to_human": {
      // The deterministic safety net may already have alerted staff for this conversation.
      const existing = box.tickets.find((t) => t.conversationId === ctx.conversation.id && t.kind === "transfer" && Date.now() - t.at < 10 * 60_000);
      if (existing) {
        if (input.urgency === "emergency") existing.urgency = "emergency";
        existing.summary = input.reason;
      } else {
        box.tickets.unshift({
          id: crypto.randomUUID(),
          kind: "transfer",
          urgency: input.urgency as "emergency" | "high" | "normal",
          phone: input.phone ? formatPhone(input.phone) : undefined,
          summary: input.reason,
          at: Date.now(),
          conversationId: ctx.conversation.id,
        });
      }
      return {
        ok: true,
        transferred: true,
        ...(ctx.conversation.safetyMessage
          ? {
              sayNow: ctx.conversation.safetyMessage,
              note: "EMERGENCY. First say sayNow word for word. Then say the on-call team has been alerted. Don't offer bookings.",
            }
          : { note: "Demo mode: the on-call staff member was alerted with a summary. Tell the caller someone will be with them right away, and keep helping until then." }),
      };
    }
  }
}
