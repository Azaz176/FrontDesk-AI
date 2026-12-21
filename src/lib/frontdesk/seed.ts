import type { ActionRecord, Appointment, Business, Conversation, Outcome, TranscriptTurn } from "./types";
import { addDays, dateLabel, fromMinutes, hoursFor, localNow, timeLabel, toMinutes, weekdayOf } from "./time";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic PRNG so the seeded calendar and history are stable for a given business and day. */
export function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(rand: () => number, items: T[]): T => items[Math.floor(rand() * items.length)];

const FIRST = ["Emily", "Jacob", "Olivia", "Michael", "Sophia", "Daniel", "Ava", "Ethan", "Mia", "Noah", "Isabella", "Liam", "Grace", "Lucas", "Chloe", "Ryan", "Hannah", "Carlos", "Aisha", "Tyler", "Megan", "Andre", "Priya", "Kevin", "Lauren", "Marcus", "Natalie", "Diego"];
const LAST = ["Johnson", "Martinez", "Nguyen", "Smith", "Brown", "Garcia", "Williams", "Davis", "Lopez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Lee", "Harris", "Clark", "Lewis", "Walker"];

export const randomName = (rand: () => number) => `${pick(rand, FIRST)} ${pick(rand, LAST)}`;
const areaCode = (business: Business) => business.phone.slice(1, 4);
const randomPhone = (rand: () => number, business: Business) =>
  `(${areaCode(business)}) 555-01${String(Math.floor(rand() * 100)).padStart(2, "0")}`;

export function confirmationCode(rand: () => number = Math.random): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return `${letters[Math.floor(rand() * letters.length)]}${letters[Math.floor(rand() * letters.length)]}${Math.floor(1000 + rand() * 9000)}`;
}

/** The phone numbers used in the suggested "reschedule/cancel" prompts always have a booking. */
export const KNOWN_CALLERS: Partial<Record<Business["id"], { name: string; phone: string; serviceId: string; inDays: number }>> = {
  dental: { name: "Rachel Kim", phone: "(512) 555-0188", serviceId: "cleaning", inDays: 3 },
  salon: { name: "Jessica Alvarez", phone: "(305) 555-0199", serviceId: "color", inDays: 2 },
  hvac: { name: "Tom Becker", phone: "(602) 555-0166", serviceId: "tune-up", inDays: 2 },
};

/** Pre-fills the next two weeks so the calendar looks like a real, busy business. */
export function seedAppointments(business: Business, now = Date.now()): Appointment[] {
  const today = localNow(business.timeZone, now).date;
  const rand = rng(`${business.id}:${today}:calendar`);
  const appts: Appointment[] = [];
  const windowed = business.id === "hvac";
  const step = windowed ? 120 : 30;

  for (let i = 0; i < 14; i++) {
    const date = addDays(today, i);
    const hours = hoursFor(business, date);
    if (!hours) continue;
    // Busier earlier in the week and the next few days, like a real schedule.
    const density = (windowed ? 0.5 : 0.42) + (i < 3 ? 0.15 : 0) - (i > 9 ? 0.12 : 0);
    let t = hours[0] * 60;
    const close = hours[1] * 60;
    while (t < close) {
      const service = pick(rand, business.services.filter((s) => s.id !== "emergency"));
      const duration = windowed ? 120 : service.durationMin;
      if (rand() < density && t + duration <= close) {
        appts.push({
          id: `seed-${date}-${t}`,
          code: confirmationCode(rand),
          serviceId: service.id,
          date,
          start: fromMinutes(t),
          durationMin: duration,
          customerName: randomName(rand),
          phone: randomPhone(rand, business),
          source: "existing",
          status: "booked",
          createdAt: now - 86_400_000 * (2 + Math.floor(rand() * 10)),
        });
        t += windowed ? step : Math.ceil(duration / 30) * 30;
      } else {
        t += step;
      }
    }
  }

  const known = KNOWN_CALLERS[business.id];
  if (known) {
    let date = addDays(today, known.inDays);
    for (let guard = 0; guard < 7 && !hoursFor(business, date); guard++) date = addDays(date, 1);
    const hours = hoursFor(business, date);
    if (hours) {
      const service = business.services.find((s) => s.id === known.serviceId) ?? business.services[0];
      const start = fromMinutes(hours[0] * 60 + (windowed ? 120 : 120));
      const duration = windowed ? 120 : service.durationMin;
      // Drop any seeded booking that overlaps the known caller's slot.
      const s = toMinutes(start);
      for (let i = appts.length - 1; i >= 0; i--) {
        const a = appts[i];
        if (a.date === date && toMinutes(a.start) < s + duration && s < toMinutes(a.start) + a.durationMin) appts.splice(i, 1);
      }
      appts.push({
        id: `known-${business.id}`,
        code: "KM2048",
        serviceId: service.id,
        date,
        start,
        durationMin: duration,
        customerName: known.name,
        phone: known.phone,
        source: "existing",
        status: "booked",
        createdAt: now - 86_400_000 * 6,
      });
    }
  }
  return appts;
}

const OUTCOME_WEIGHTS: [Outcome, number][] = [
  ["booked", 0.36],
  ["answered", 0.3],
  ["rescheduled", 0.08],
  ["message", 0.1],
  ["escalated", 0.07],
  ["cancelled", 0.05],
  ["abandoned", 0.04],
];

function weightedOutcome(rand: () => number): Outcome {
  let r = rand();
  for (const [outcome, w] of OUTCOME_WEIGHTS) {
    if ((r -= w) <= 0) return outcome;
  }
  return "answered";
}

/** Builds a plausible conversation (transcript, actions, summary) for the simulated history. */
function synthConversation(business: Business, rand: () => number, startedAt: number, afterHours: boolean, id: string): Conversation {
  const outcome = weightedOutcome(rand);
  const name = randomName(rand);
  const first = name.split(" ")[0];
  const bookable = business.services.filter((s) => s.id !== "emergency");
  const service = pick(rand, bookable);
  const kb = pick(rand, business.knowledge);
  const channel = rand() < 0.68 ? "voice" : "chat";
  const day = dateLabel(addDays(localNow(business.timeZone, startedAt).date, 1 + Math.floor(rand() * 5)));
  const slot = timeLabel(fromMinutes((9 + Math.floor(rand() * 7)) * 60 + (rand() < 0.5 ? 0 : 30)));
  const code = confirmationCode(rand);
  let t = startedAt;
  const turns: TranscriptTurn[] = [];
  const actions: ActionRecord[] = [];
  const say = (role: TranscriptTurn["role"], text: string) => turns.push({ role, text, at: (t += 4000 + Math.floor(rand() * 9000)) });
  const act = (tool: string, input: Record<string, unknown>, output: unknown) => actions.push({ tool, input, output, ok: true, at: t });

  say("agent", business.greeting);
  let summary = "";
  let valueUsd = 0;
  let sentiment: Conversation["sentiment"] = "positive";
  let followUp: string | undefined;

  switch (outcome) {
    case "booked": {
      say("caller", `Hi, I'd like to book a ${service.name.toLowerCase()}.`);
      say("agent", `Happy to help. The ${service.name.toLowerCase()} is ${service.priceLabel}. What day works best for you?`);
      say("caller", `${day.split(",")[0]} if possible.`);
      act("check_availability", { serviceId: service.id, date: day }, { slots: [slot] });
      say("agent", `I have ${slot} open on ${day}. Would that work?`);
      say("caller", "Perfect, let's do that.");
      say("agent", "Great. Can I get your full name and the best phone number?");
      say("caller", `${name}, ${randomPhone(rand, business)}.`);
      act("book_appointment", { serviceId: service.id, customerName: name }, { confirmationCode: code });
      say("agent", `You're all set for ${day} at ${slot}. I've texted you a confirmation, code ${code}. Anything else?`);
      say("caller", "No, that's it. Thanks!");
      summary = `${name} booked a ${service.name.toLowerCase()} for ${day} at ${slot}.${afterHours ? " Booked after hours." : ""}`;
      valueUsd = service.price;
      break;
    }
    case "answered": {
      say("caller", `Quick question about ${kb.topic.toLowerCase()}.`);
      act("get_business_info", { question: kb.topic }, { found: true });
      say("agent", kb.answer);
      say("caller", "Great, that's all I needed.");
      summary = `${first} asked about ${kb.topic.toLowerCase()}; answered from the knowledge base.`;
      sentiment = rand() < 0.8 ? "positive" : "neutral";
      break;
    }
    case "rescheduled": {
      say("caller", "I need to move my appointment.");
      act("find_appointment", { phone: "***" }, { found: true });
      say("agent", `I found your ${service.name.toLowerCase()}. What day works better?`);
      say("caller", `${day.split(",")[0]} afternoon?`);
      act("reschedule_appointment", { date: day, time: slot }, { ok: true });
      say("agent", `Done. You're now booked for ${day} at ${slot}.`);
      summary = `${name} moved their ${service.name.toLowerCase()} to ${day} at ${slot}.`;
      valueUsd = 0;
      sentiment = "positive";
      break;
    }
    case "message": {
      say("caller", "Can someone call me back about a quote?");
      act("take_message", { kind: "quote" }, { ticket: true });
      say("agent", "Absolutely. I've passed your details to the team, and someone will call you back within one business hour.");
      summary = `${name} asked for a callback about pricing. Message left for the team.`;
      followUp = `Call ${first} back about a quote.`;
      sentiment = "neutral";
      break;
    }
    case "escalated": {
      say("caller", business.suggestedPrompts[2]?.text ?? "I need help urgently.");
      act("transfer_to_human", { urgency: "high" }, { transferred: true });
      say("agent", "I'm sorry you're dealing with that. I'm connecting you with a team member right now, and I've passed along everything you told me.");
      summary = `Urgent request from ${name}; transferred to staff with a summary.`;
      followUp = `Confirm ${first}'s urgent issue was resolved.`;
      sentiment = "negative";
      break;
    }
    case "cancelled": {
      say("caller", "I need to cancel my appointment.");
      act("cancel_appointment", { reason: "schedule conflict" }, { ok: true });
      say("agent", "No problem, I've cancelled it. Would you like to rebook for another day?");
      say("caller", "Not right now, thanks.");
      summary = `${name} cancelled their ${service.name.toLowerCase()} (schedule conflict).`;
      followUp = `Offer ${first} a new time next week.`;
      sentiment = "neutral";
      break;
    }
    case "abandoned": {
      say("caller", "Hi, um, actually never mind.");
      summary = "The caller hung up before stating a need.";
      sentiment = "neutral";
      break;
    }
  }

  return {
    id,
    channel,
    startedAt,
    endedAt: t + 3000,
    afterHours,
    callerName: outcome === "abandoned" ? undefined : name,
    transcript: turns,
    actions,
    outcome,
    summary,
    sentiment,
    followUp,
    valueUsd,
    live: false,
  };
}

/** 14 days of simulated history so the owner dashboard reads like a business that has used the agent for a while. */
export function seedHistory(business: Business, now = Date.now()): Conversation[] {
  const today = localNow(business.timeZone, now).date;
  const out: Conversation[] = [];
  for (let back = 14; back >= 1; back--) {
    const date = addDays(today, -back);
    const rand = rng(`${business.id}:${date}:history`);
    const weekday = weekdayOf(date);
    const open = !!business.hours[weekday];
    const volume = Math.round(business.dailyVolume * (open ? 0.85 + rand() * 0.35 : 0.35 + rand() * 0.2));
    // Anchor to the business's local midnight for this date.
    const dayStart = now - back * 86_400_000 - localNow(business.timeZone, now).minutes * 60_000;
    for (let i = 0; i < volume; i++) {
      // About 30% of contacts arrive outside opening hours.
      const after = !open || rand() < 0.3;
      const hours = business.hours[weekday] ?? [9, 17];
      const minute = after
        ? (rand() < 0.5 ? Math.floor(rand() * hours[0] * 60) : hours[1] * 60 + Math.floor(rand() * (24 - hours[1]) * 60))
        : hours[0] * 60 + Math.floor(rand() * (hours[1] - hours[0]) * 60);
      out.push(synthConversation(business, rand, dayStart + minute * 60_000, after, `h-${business.id}-${date}-${i}`));
    }
  }
  return out.sort((a, b) => b.startedAt - a.startedAt);
}
