// Security checks for the voice endpoint. Usage: node scripts/security-test.mjs [baseUrl]
import WebSocket from "ws";

const BASE = process.argv[2] ?? "http://localhost:3000";
const url = BASE.replace(/^http/, "ws") + "/api/voice";
let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures++;
};

function connect(origin) {
  return new Promise((resolve) => {
    const ws = new WebSocket(url, origin ? { headers: { origin } } : {});
    ws.on("open", () => resolve({ ws, status: 101 }));
    ws.on("unexpected-response", (_req, res) => resolve({ status: res.statusCode }));
    ws.on("error", () => resolve({ status: 0 }));
  });
}

const foreign = await connect("https://evil.example.com");
check("foreign origin rejected", foreign.status === 403, `status=${foreign.status}`);

const none = await connect(undefined);
check("missing origin rejected", none.status === 403, `status=${none.status}`);

const own = await connect(BASE);
check("own origin accepted", own.status === 101);
if (own.ws) {
  const closed = new Promise((resolve) => own.ws.on("close", (code) => resolve(code)));
  own.ws.send(JSON.stringify({ type: "start", businessId: "../../etc", sandboxId: "x" }));
  const code = await closed;
  check("invalid start message rejected", code === 4001, `close=${code}`);
}

const idle = await connect(BASE);
if (idle.ws) {
  const t0 = Date.now();
  const code = await new Promise((resolve) => idle.ws.on("close", (c) => resolve(c)));
  check("socket without start closed by server", code === 4000 && Date.now() - t0 < 15_000, `close=${code} after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

const big = await fetch(`${BASE}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: "x".repeat(300_000) });
check("oversized chat body rejected", big.status === 413, `status=${big.status}`);

console.log(failures ? `\n${failures} failure(s)` : "\nAll security checks passed");
process.exit(failures ? 1 : 0);
