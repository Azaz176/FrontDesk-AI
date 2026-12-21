import type { NextRequest } from "next/server";
import { getBusiness, isBusinessId } from "@/lib/frontdesk/businesses";
import { jsonError, rateLimited } from "@/lib/frontdesk/http";
import { getHistory, getSandbox, isSandboxId } from "@/lib/frontdesk/store";
import { addDays, localNow, shortDateLabel } from "@/lib/frontdesk/time";
import type { BusinessId, Conversation, Outcome } from "@/lib/frontdesk/types";

/** Plausible "questions the AI couldn't answer" so owners see how the knowledge base improves. */
const SEEDED_GAPS: Record<BusinessId, string[]> = {
  dental: ["Do you offer dental implants, and how much?", "Can I bring my own whitening trays?", "Do you have evening appointments after 6?"],
  hvac: ["Do you install ductless mini-splits?", "Can you service a swamp cooler?", "Do you offer senior discounts?"],
  salon: ["Do you do keratin treatments?", "Can I book a lash lift?", "Do you have gift cards?"],
};

// Staff time per contact (minutes) plus admin per booking; shown to owners as the assumption behind "hours saved".
const STAFF_MIN_PER_CONTACT = 4;
const ADMIN_MIN_PER_BOOKING = 2;

const durationSec = (c: Conversation) => Math.max(0, Math.round(((c.endedAt ?? Date.now()) - c.startedAt) / 1000));

export async function GET(req: NextRequest) {
  const businessId = req.nextUrl.searchParams.get("businessId");
  const sandboxId = req.nextUrl.searchParams.get("sandboxId");
  if (!isBusinessId(businessId)) return jsonError("Unknown businessId");
  if (!isSandboxId(sandboxId)) return jsonError("Invalid sandboxId");
  const limited = rateLimited(req, "dashboard", 120);
  if (limited) return limited;

  const business = getBusiness(businessId);
  const box = getSandbox(sandboxId, businessId);
  const yours = box.conversations.filter((c) => c.transcript.some((t) => t.role === "caller"));
  const all = [...yours, ...getHistory(businessId)];
  const today = localNow(business.timeZone).date;
  const dayOf = (ts: number) => localNow(business.timeZone, ts).date;

  const outcomes: Record<Outcome, number> = { booked: 0, rescheduled: 0, cancelled: 0, answered: 0, message: 0, escalated: 0, abandoned: 0 };
  const byHour = Array.from({ length: 24 }, () => 0);
  const series = new Map<string, { date: string; label: string; conversations: number; bookings: number; revenue: number; afterHours: number }>();
  for (let i = 14; i >= 0; i--) {
    const date = addDays(today, -i);
    series.set(date, { date, label: i === 0 ? "Today" : shortDateLabel(date), conversations: 0, bookings: 0, revenue: 0, afterHours: 0 });
  }

  let revenue = 0;
  let afterHoursRevenue = 0;
  let afterHours = 0;
  let voice = 0;
  let talkSec = 0;
  for (const c of all) {
    const outcome = c.outcome ?? "answered";
    outcomes[outcome]++;
    revenue += c.valueUsd;
    if (c.afterHours) {
      afterHours++;
      afterHoursRevenue += c.valueUsd;
    }
    if (c.channel === "voice") voice++;
    talkSec += durationSec(c);
    byHour[Math.floor(localNow(business.timeZone, c.startedAt).minutes / 60)]++;
    const day = series.get(dayOf(c.startedAt));
    if (day) {
      day.conversations++;
      day.revenue += c.valueUsd;
      if (outcome === "booked") day.bookings++;
      if (c.afterHours) day.afterHours++;
    }
  }

  const total = all.length || 1;
  const resolved = total - outcomes.escalated - outcomes.message - outcomes.abandoned;
  const staffMinutes = all.length * STAFF_MIN_PER_CONTACT + outcomes.booked * ADMIN_MIN_PER_BOOKING;

  const recent = all
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 40)
    .map((c) => ({
      id: c.id,
      channel: c.channel,
      startedAt: c.startedAt,
      durationSec: durationSec(c),
      afterHours: c.afterHours,
      callerName: c.callerName,
      outcome: c.outcome ?? (c.live ? undefined : "answered"),
      summary: c.summary,
      sentiment: c.sentiment,
      followUp: c.followUp,
      valueUsd: c.valueUsd,
      live: c.live,
      yours: yours.includes(c),
      transcript: c.transcript,
      actions: c.actions.map((a) => ({ tool: a.tool, ok: a.ok, at: a.at })),
    }));

  const followUps = [
    ...box.tickets.map((t) => ({ text: `${t.kind === "transfer" ? "Transfer" : t.kind === "quote" ? "Quote" : "Callback"}: ${t.summary}`, urgency: t.urgency, at: t.at, yours: true })),
    ...all
      .filter((c) => c.followUp && Date.now() - c.startedAt < 3 * 86_400_000 && !yours.includes(c))
      .slice(0, 6)
      .map((c) => ({ text: c.followUp!, urgency: c.outcome === "escalated" ? "high" : "normal", at: c.startedAt, yours: false })),
  ].slice(0, 8);

  return Response.json(
    {
      business: { id: business.id, name: business.name, shortIndustry: business.shortIndustry },
      kpis: {
        conversations: all.length,
        voiceShare: voice / total,
        bookings: outcomes.booked,
        bookingRate: outcomes.booked / total,
        revenue,
        afterHours,
        afterHoursShare: afterHours / total,
        afterHoursRevenue,
        resolvedRate: resolved / total,
        escalations: outcomes.escalated,
        hoursSaved: staffMinutes / 60,
        avgHandleSec: Math.round(talkSec / total),
        yourConversations: yours.length,
      },
      assumptions: { staffMinPerContact: STAFF_MIN_PER_CONTACT, adminMinPerBooking: ADMIN_MIN_PER_BOOKING },
      series: [...series.values()],
      outcomes,
      byHour,
      recent,
      followUps,
      gaps: [
        ...box.gaps.map((g) => ({ question: g.question, yours: true })),
        ...SEEDED_GAPS[businessId].map((q) => ({ question: q, yours: false })),
      ].slice(0, 8),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
