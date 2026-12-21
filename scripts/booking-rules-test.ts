// Offline test: voice bookings require a read-back and a caller reply; chat books directly. Usage: npx tsx scripts/booking-rules-test.ts
import { BUSINESSES } from "../src/lib/frontdesk/businesses";
import { getSandbox } from "../src/lib/frontdesk/store";
import { autoEscalate, runTool } from "../src/lib/frontdesk/tools";
import type { Channel, Conversation } from "../src/lib/frontdesk/types";

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures++;
};

function setup(channel: Channel, sandbox: string) {
  const business = BUSINESSES.dental;
  const box = getSandbox(sandbox, "dental");
  const conversation: Conversation = { id: sandbox, channel, startedAt: Date.now(), afterHours: false, transcript: [], actions: [], valueUsd: 0, live: true };
  const ctx = { business, box, conversation };
  // Find a real open slot a few days out.
  let slot: { date: string; time: string } | null = null;
  for (let i = 2; i < 10 && !slot; i++) {
    const date = new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10);
    const out = runTool("check_availability", { serviceId: "cleaning", date }, ctx) as { available?: boolean; slots?: { time: string }[] };
    if (out.available && out.slots?.length) slot = { date, time: out.slots[0].time };
  }
  const booking = { serviceId: "cleaning", ...slot!, customerName: "Test Caller", phone: "512-555-0177" };
  return { ctx, conversation, booking };
}

{
  const { ctx, conversation, booking } = setup("voice", "rules-voice-0001");
  conversation.transcript.push({ role: "caller", text: "Book me in", at: Date.now() });
  const first = runTool("book_appointment", booking, ctx);
  check("voice: first call returns a read-back, books nothing", first.needsConfirmation === true && !first.booked, String(first.readBack));
  const repeat = runTool("book_appointment", booking, ctx);
  check("voice: immediate second call (no caller reply) still not booked", repeat.needsConfirmation === true);
  conversation.transcript.push({ role: "caller", text: "Yes, that's right", at: Date.now() });
  const changed = runTool("book_appointment", { ...booking, phone: "512-555-0999" }, ctx);
  check("voice: changed details need a fresh read-back", changed.needsConfirmation === true);
  conversation.transcript.push({ role: "caller", text: "Yes", at: Date.now() });
  const confirmed = runTool("book_appointment", { ...booking, phone: "512-555-0999" }, ctx);
  check("voice: matching call after the caller's yes books", confirmed.booked === true, String(confirmed.confirmationCode));
}
{
  const { ctx, booking } = setup("chat", "rules-chat-0001");
  const out = runTool("book_appointment", booking, ctx);
  check("chat: books directly (details are typed, shown on a card)", out.booked === true);
}
{
  const cases: [keyof typeof BUSINESSES, string, boolean][] = [
    ["hvac", "I think I smell gas near my furnace", true],
    ["hvac", "My carbon monoxide alarm keeps beeping", true],
    ["hvac", "There's a rotten egg smell in the basement", true],
    ["hvac", "My gas furnace won't turn on", false],
    ["hvac", "How much is a gas furnace tune-up?", false],
    ["dental", "My face is swollen and it's hard to swallow", true],
    ["dental", "I can't breathe properly since the extraction", true],
    ["dental", "My tooth hurts when I swallow cold water", false],
    ["salon", "My scalp is blistering after the color", true],
    ["salon", "My throat is closing up", true],
    ["salon", "Can I get a blowout on Saturday?", false],
  ];
  for (const [id, text, expected] of cases) {
    const box = getSandbox(`rules-safety-${id}-01`, id);
    const conversation: Conversation = { id: `s-${text}`, channel: "voice", startedAt: Date.now(), afterHours: false, transcript: [], actions: [], valueUsd: 0, live: true };
    const raised = autoEscalate({ business: BUSINESSES[id], box, conversation }, text);
    check(`safety net [${id}] "${text}" -> ${expected ? "alert" : "no alert"}`, raised === expected);
  }
  const box = getSandbox("rules-safety-dup-01", "hvac");
  const conversation: Conversation = { id: "dup", channel: "voice", startedAt: Date.now(), afterHours: false, transcript: [], actions: [], valueUsd: 0, live: true };
  const ctx = { business: BUSINESSES.hvac, box, conversation };
  autoEscalate(ctx, "I smell gas");
  const transferOut = runTool("transfer_to_human", { urgency: "emergency", reason: "Gas smell near furnace" }, ctx);
  check("model transfer after safety net returns the exact safety sentence", /leave the home/i.test(String(transferOut.sayNow)), String(transferOut.sayNow));
  autoEscalate(ctx, "the gas smell is getting stronger");
  const tickets = box.tickets.filter((t) => t.conversationId === "dup");
  check("safety net + model transfer = one ticket, model's summary kept", tickets.length === 1 && tickets[0].summary === "Gas smell near furnace", `${tickets.length} ticket(s)`);
}
console.log(failures ? `\n${failures} failure(s)` : "\nAll booking and safety rule checks passed");
process.exit(failures ? 1 : 0);
