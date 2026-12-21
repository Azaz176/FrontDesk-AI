// Measures how long the voice agent talks per turn across realistic scenarios.
// Usage: node scripts/voice-verbosity.mjs [baseUrl]
import WebSocket from "ws";

const BASE = process.argv[2] ?? "http://localhost:3000";
const SCENARIOS = [
  { businessId: "dental", lines: ["Hi, I need a cleaning next week.", "Wednesday afternoon please.", "The first time works. I'm Sam Lee, 512-555-0133.", "Yes, that's right."] },
  { businessId: "hvac", lines: ["My AC is blowing warm air.", "How much does a repair visit cost?", "Okay, what's the earliest you can come?"] },
  { businessId: "salon", lines: ["How much is a women's cut?", "Do you take walk-ins?", "Okay thanks, that's all."] },
];

function runCall({ businessId, lines }) {
  return new Promise((resolve) => {
    const ws = new WebSocket(BASE.replace(/^http/, "ws") + "/api/voice", { headers: { origin: BASE } });
    const turns = [];
    let current = null;
    let step = 0;
    let lastAudio = Date.now();
    let silence;
    const startTurn = () => (current = { words: 0, audioBytes: 0, text: "" });
    startTurn();
    ws.on("open", () => {
      ws.send(JSON.stringify({ type: "start", businessId, sandboxId: `verb-${businessId}-${Date.now()}` }));
      const frame = Buffer.alloc(1024);
      silence = setInterval(() => ws.readyState === 1 && ws.send(frame), 32);
    });
    ws.on("message", (data, isBinary) => {
      if (isBinary) {
        current.audioBytes += data.length;
        lastAudio = Date.now();
        return;
      }
      const m = JSON.parse(data.toString());
      if (m.type === "transcript" && m.role === "agent") {
        current.text += ` ${m.text}`;
        current.words += m.text.split(/\s+/).filter(Boolean).length;
      }
      if (m.type === "ended") {
        clearInterval(silence);
        resolve(turns);
      }
    });
    const driver = setInterval(() => {
      if (current.audioBytes && Date.now() - lastAudio > 2500) {
        turns.push({ ...current, seconds: current.audioBytes / 48000 });
        if (step >= lines.length) {
          clearInterval(driver);
          ws.send(JSON.stringify({ type: "stop" }));
          return;
        }
        ws.send(JSON.stringify({ type: "text", text: lines[step++] }));
        startTurn();
        lastAudio = Date.now();
      }
    }, 300);
    setTimeout(() => ws.send(JSON.stringify({ type: "stop" })), 120_000);
  });
}

const all = [];
for (const s of SCENARIOS) {
  const turns = await runCall(s);
  console.log(`\n== ${s.businessId} ==`);
  turns.forEach((t, i) => console.log(`  agent turn ${i}: ${t.words} words, ${t.seconds.toFixed(1)}s  |${t.text}`));
  all.push(...turns.slice(1)); // skip the fixed greeting
}
const avgWords = all.reduce((s, t) => s + t.words, 0) / all.length;
const avgSec = all.reduce((s, t) => s + t.seconds, 0) / all.length;
const maxSec = Math.max(...all.map((t) => t.seconds));
console.log(`\nREPLIES: ${all.length}  avg ${avgWords.toFixed(1)} words, avg ${avgSec.toFixed(1)}s, longest ${maxSec.toFixed(1)}s`);
