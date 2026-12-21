// Offline regression test for knowledge lookup (no AWS calls). Usage: npx tsx scripts/knowledge-test.ts
import { BUSINESSES } from "../src/lib/frontdesk/businesses";
import { getSandbox } from "../src/lib/frontdesk/store";
import { runTool } from "../src/lib/frontdesk/tools";
import type { BusinessId, Conversation } from "../src/lib/frontdesk/types";

const cases: [BusinessId, string, boolean][] = [
  ["dental", "Do you take Delta Dental?", true],
  ["dental", "What are your hours on Friday?", true],
  ["dental", "How much is teeth whitening?", true],
  ["dental", "Do you see kids?", true],
  ["dental", "Is there parking?", true],
  ["dental", "What's your cancellation policy?", true],
  ["dental", "Do you have payment plans or financing?", true],
  ["dental", "What services do you offer?", true],
  ["dental", "Do you offer Botox injections?", false],
  ["dental", "Do you do dental implants?", false],
  ["hvac", "Do you service Scottsdale?", true],
  ["hvac", "When does the technician arrive?", true],
  ["hvac", "Do you have a maintenance plan?", true],
  ["hvac", "Do you install solar panels?", false],
  ["salon", "Do you take walk-ins?", true],
  ["salon", "Do I need a patch test for color?", true],
  ["salon", "How much is balayage?", true],
  ["salon", "Do you do keratin treatments?", false],
  ["salon", "Do you sell gift cards?", false],
  ["salon", "Do you sell Olaplex?", true],
];

let failures = 0;
for (const [id, question, expectFound] of cases) {
  const box = getSandbox("knowledge-test-0001", id);
  const conversation: Conversation = { id: "t", channel: "chat", startedAt: Date.now(), afterHours: false, transcript: [], actions: [], valueUsd: 0, live: false };
  const out = runTool("get_business_info", { question }, { business: BUSINESSES[id], box, conversation });
  const ok = out.found === expectFound;
  if (!ok) failures++;
  const topics = ((out.results as { topic: string }[] | undefined) ?? []).map((r) => r.topic).join(", ");
  const services = ((out.services as { service: string }[] | undefined) ?? []).length;
  console.log(`${ok ? "PASS" : "FAIL"}  [${id}] ${question}  -> found=${out.found}${topics ? ` (${topics})` : ""}${services ? ` +${services} services` : ""}`);
}
console.log(failures ? `\n${failures} failure(s)` : "\nAll knowledge checks passed");
process.exit(failures ? 1 : 0);
