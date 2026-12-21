// Checks that the voice agent resolves weekday names itself instead of asking "which Wednesday?".
// Usage: node scripts/voice-dates-test.mjs [baseUrl] [runs]
import WebSocket from "ws";

const BASE = process.argv[2] ?? "http://localhost:3000";
const RUNS = Number(process.argv[3] ?? 3);
const PROMPTS = ["I need a cleaning on Wednesday afternoon.", "Can I come in Thursday morning for a cleaning?", "Do you have anything tomorrow for a cleaning?"];

function run(line) {
  return new Promise((resolve) => {
    const ws = new WebSocket(BASE.replace(/^http/, "ws") + "/api/voice", { headers: { origin: BASE } });
    let greeted = false;
    let sent = false;
    let reply = "";
    let checked = false;
    let lastAudio = Date.now();
    let silence;
    ws.on("open", () => {
      ws.send(JSON.stringify({ type: "start", businessId: "dental", sandboxId: `dates-${Date.now()}` }));
      const frame = Buffer.alloc(1024);
      silence = setInterval(() => ws.readyState === 1 && ws.send(frame), 32);
    });
    ws.on("message", (data, isBinary) => {
      if (isBinary) {
        greeted = true;
        lastAudio = Date.now();
        return;
      }
      const m = JSON.parse(data.toString());
      if (sent && m.type === "transcript" && m.role === "agent") reply += ` ${m.text}`;
      if (sent && m.type === "tool" && m.name === "check_availability") checked = true;
      if (m.type === "ended") {
        clearInterval(silence);
        resolve({ reply: reply.trim(), checked });
      }
    });
    const driver = setInterval(() => {
      if (greeted && !sent && Date.now() - lastAudio > 1500) {
        ws.send(JSON.stringify({ type: "text", text: line }));
        sent = true;
        lastAudio = Date.now();
      } else if (sent && reply && Date.now() - lastAudio > 6000) {
        clearInterval(driver);
        ws.send(JSON.stringify({ type: "stop" }));
      }
    }, 300);
  });
}

let pass = 0;
let total = 0;
for (let i = 0; i < RUNS; i++) {
  for (const line of PROMPTS) {
    const { reply, checked } = await run(line);
    const asked = /which (wednesday|thursday|day|date)|what date/i.test(reply);
    const ok = checked && !asked;
    total++;
    if (ok) pass++;
    console.log(`${ok ? "PASS" : "FAIL"}  "${line}" -> checked=${checked} | ${reply}`);
  }
}
console.log(`\n${pass}/${total} resolved the date without asking`);
process.exit(pass === total ? 0 : 1);
