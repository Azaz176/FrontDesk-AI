import { connection } from "next/server";
import { storeStats } from "@/lib/frontdesk/store";

export async function GET() {
  await connection();
  const g = globalThis as typeof globalThis & { __frontdeskVoice?: { activeCalls: () => number } };
  return Response.json(
    { ok: true, ...storeStats(), activeCalls: g.__frontdeskVoice?.activeCalls() ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
