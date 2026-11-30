// Voice pipeline test: WebSocket -> Nova 2 Sonic -> tools -> shared sandbox state.
// Streams silence as "microphone" audio and drives the caller side with typed text.
// Usage: node scripts/voice-test.mjs [baseUrl]
import WebSocket from "ws";

const BASE = process.argv[2] ?? "http://localhost:3000";
const businessId = process.argv[3] ?? "dental";
const sandboxId = `voice-${Date.now()}`;
const url = BASE.replace(/^http/, "ws") + "/api/voice";
const started = Date.now();
const stamp = () => `[${((Date.now() - started) / 1000).toFixed(1)}s]`;

const ws = new WebSocket(url, { headers: { origin: BASE } });
let audioBytes = 0;
let firstAudioAt = 0;
const tools = [];
let ended = null;
let silence;

const lines = [
  "Hi, I'd like to book a cleaning for tomorrow afternoon, or the next open day.",
  "My name is Sam Voice and my number is 512-555-0122.",
  "The first afternoon time works for me.",
  "Yes, that's all correct, please book it.",
  "Yes, go ahead and confirm the booking.",
];
let step = 0;
let lastAgentAt = Date.now();

ws.on("open", () => {
  ws.send(JSON.stringify({ type: "start", businessId, sandboxId }));
  const frame = Buffer.alloc(1024); // 32 ms of 16 kHz PCM16 silence
  silence = setInterval(() => ws.readyState === 1 && ws.send(frame), 32);
});

ws.on("message", (data, isBinary) => {
  if (isBinary) {
    if (!firstAudioAt) firstAudioAt = Date.now();
    audioBytes += data.length;
    lastAgentAt = Date.now();
    return;
  }
  const m = JSON.parse(data.toString());
  if (m.type === "transcript") console.log(`${stamp()} ${m.role}: ${m.text}`);
  else if (m.type === "tool" && m.status === "done") {
    tools.push(m);
    console.log(`${stamp()} TOOL ${m.name} ${JSON.stringify(m.input)} -> ok=${m.output?.ok}`);
  } else if (m.type === "ended") {
    ended = m;
    console.log(`${stamp()} ENDED ${JSON.stringify(m.conversation)}`);
  } else console.log(`${stamp()} ${m.type} ${m.message ?? m.reason ?? ""}`);
});

ws.on("close", (code, reason) => {
  clearInterval(silence);
  console.log(`${stamp()} socket closed ${code} ${reason}`);
  void finish();
});

// Speak the next line once the agent has been quiet for a moment.
const driver = setInterval(() => {
  const booked = tools.some((t) => t.name === "book_appointment" && t.output?.ok);
  if (booked || step >= lines.length) {
    if (Date.now() - lastAgentAt > 6000) {
      clearInterval(driver);
      ws.send(JSON.stringify({ type: "stop" }));
    }
    return;
  }
  if (firstAudioAt && Date.now() - lastAgentAt > 2500) {
    console.log(`${stamp()} caller (typed): ${lines[step]}`);
    ws.send(JSON.stringify({ type: "text", text: lines[step++] }));
    lastAgentAt = Date.now();
  }
}, 500);

setTimeout(() => {
  console.log("Timeout, hanging up");
  ws.send(JSON.stringify({ type: "stop" }));
}, 90_000);

let finished = false;
async function finish() {
  if (finished) return;
  finished = true;
  clearInterval(driver);
  const box = await fetch(`${BASE}/api/sandbox?businessId=${businessId}&sandboxId=${sandboxId}`).then((r) => r.json());
  const results = {
    greetingAudio: firstAudioAt ? `${((firstAudioAt - started) / 1000).toFixed(1)}s to first audio` : "none",
    agentAudioSeconds: (audioBytes / 48000).toFixed(1),
    booked: tools.some((t) => t.name === "book_appointment" && t.output?.ok),
    sharedStateAiBookings: box.aiBookings,
    summary: ended?.conversation?.summary,
  };
  console.log(JSON.stringify(results, null, 2));
  const pass = results.booked && box.aiBookings === 1 && !!ended?.conversation?.summary;
  console.log(pass ? "VOICE TEST PASSED" : "VOICE TEST FAILED");
  process.exit(pass ? 0 : 1);
}
