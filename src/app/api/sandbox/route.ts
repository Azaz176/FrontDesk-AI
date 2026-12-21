import type { NextRequest } from "next/server";
import { getBusiness, isBusinessId } from "@/lib/frontdesk/businesses";
import { jsonError, rateLimited } from "@/lib/frontdesk/http";
import { getSandbox, isSandboxId, resetSandbox } from "@/lib/frontdesk/store";
import { addDays, dateLabel, hoursFor, isOpenNow, localNow, shortDateLabel, timeLabel, fromMinutes, toMinutes } from "@/lib/frontdesk/time";
import { slotLabel } from "@/lib/frontdesk/tools";
import type { BusinessId, Sandbox } from "@/lib/frontdesk/types";

const DAYS_SHOWN = 6;

function view(box: Sandbox) {
  const business = getBusiness(box.businessId);
  const now = localNow(business.timeZone);
  const days: { date: string; label: string; shortLabel: string; open: number; close: number; appointments: unknown[] }[] = [];
  for (let i = 0; days.length < DAYS_SHOWN && i < 14; i++) {
    const date = addDays(now.date, i);
    const hours = hoursFor(business, date);
    if (!hours) continue;
    days.push({
      date,
      label: dateLabel(date),
      shortLabel: i === 0 ? "Today" : i === 1 ? "Tomorrow" : shortDateLabel(date),
      open: hours[0] * 60,
      close: hours[1] * 60,
      appointments: box.appointments
        .filter((a) => a.date === date && a.status === "booked")
        .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
        .map((a) => ({
          id: a.id,
          start: toMinutes(a.start),
          durationMin: a.durationMin,
          timeLabel: slotLabel(business, a.start),
          service: business.services.find((s) => s.id === a.serviceId)?.name ?? a.serviceId,
          customer: a.source === "ai" ? a.customerName : `${a.customerName.split(" ")[0]} ${a.customerName.split(" ")[1]?.[0] ?? ""}.`,
          source: a.source,
          createdAt: a.createdAt,
          code: a.source === "ai" ? a.code : undefined,
        })),
    });
  }
  return {
    business: { id: business.id, name: business.name, city: business.city },
    localTime: timeLabel(fromMinutes(now.minutes)),
    openNow: isOpenNow(business),
    days,
    messages: box.messages.slice(0, 10),
    tickets: box.tickets.slice(0, 10),
    aiBookings: box.appointments.filter((a) => a.source === "ai" && a.status === "booked").length,
  };
}

function params(req: NextRequest): { businessId: BusinessId; sandboxId: string } | Response {
  const businessId = req.nextUrl.searchParams.get("businessId");
  const sandboxId = req.nextUrl.searchParams.get("sandboxId");
  if (!isBusinessId(businessId)) return jsonError("Unknown businessId");
  if (!isSandboxId(sandboxId)) return jsonError("Invalid sandboxId");
  return { businessId, sandboxId };
}

export async function GET(req: NextRequest) {
  const p = params(req);
  if (p instanceof Response) return p;
  const limited = rateLimited(req, "sandbox", 240);
  if (limited) return limited;
  return Response.json(view(getSandbox(p.sandboxId, p.businessId)), { headers: { "Cache-Control": "no-store" } });
}

/** Resets the visitor's sandbox (calendar, messages, live conversations) to the seeded state. */
export async function DELETE(req: NextRequest) {
  const p = params(req);
  if (p instanceof Response) return p;
  const limited = rateLimited(req, "reset", 20);
  if (limited) return limited;
  return Response.json(view(resetSandbox(p.sandboxId, p.businessId)));
}
