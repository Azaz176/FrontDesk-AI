// Offline test for the barge-in mic gate. Usage: npx tsx scripts/barge-in-test.ts
import { createBargeInGate } from "../src/lib/client/barge-in-gate";

const SILENCE = new ArrayBuffer(4);
const frame = (id: number) => Object.assign(new ArrayBuffer(4), { id }) as ArrayBuffer & { id: number };
let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures++;
};
const ids = (out: ArrayBuffer[]) => out.map((b) => (b === SILENCE ? "_" : String((b as ArrayBuffer & { id: number }).id))).join(",");

{
  const gate = createBargeInGate(SILENCE);
  check("agent silent: every frame passes", ids(gate(frame(1), 0.001, false)) === "1");
}
{
  const gate = createBargeInGate(SILENCE);
  const out = [0.005, 0.008, 0.01, 0.006].map((rms, i) => ids(gate(frame(i), rms, true)));
  check("agent speaking + echo-level audio: muted", out.every((o) => o === "_"), out.join(" "));
}
{
  const gate = createBargeInGate(SILENCE);
  gate(frame(1), 0.005, true);
  gate(frame(2), 0.005, true);
  const first = ids(gate(frame(3), 0.03, true));
  const open = ids(gate(frame(4), 0.03, true));
  check("caller speaks over agent: gate opens with pre-roll", first === "_" && open === "1,2,3,4", `first=${first} open=${open}`);
  const pause = ids(gate(frame(5), 0.004, true));
  check("short pause between words is not chopped (hold)", pause === "5");
}
{
  const gate = createBargeInGate(SILENCE);
  const spike = [ids(gate(frame(1), 0.2, true)), ids(gate(frame(2), 0.004, true))];
  check("single echo spike does not open the gate", spike.every((o) => o === "_"), spike.join(" "));
}
{
  const gate = createBargeInGate(SILENCE, { holdFrames: 3 });
  gate(frame(1), 0.05, true);
  gate(frame(2), 0.05, true);
  const after = [3, 4, 5, 6].map((i) => ids(gate(frame(i), 0.001, true)));
  check("gate closes again after the hold", after.join(" ") === "3 4 5 _", after.join(" "));
}
console.log(failures ? `\n${failures} failure(s)` : "\nAll barge-in gate checks passed");
process.exit(failures ? 1 : 0);
