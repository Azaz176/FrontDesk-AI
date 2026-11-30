import { createServer } from "node:http";
import { WebSocketServer } from "ws";

// `--production` works on every OS (inline NODE_ENV=... does not work in Windows npm scripts).
if (process.argv.includes("--production")) (process.env as Record<string, string>).NODE_ENV = "production";
const dev = process.env.NODE_ENV !== "production";

const port = Number(process.env.PORT ?? 3000);
// HOSTNAME is often preset by containers (to the container ID), so binding uses its own variable.
const hostname = process.env.BIND_HOST ?? "0.0.0.0";

/** Origins allowed to open a voice call: the site itself plus ALLOWED_ORIGINS. */
function originAllowed(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return false;
  const allowed = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
  if (allowed.includes(origin)) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function main() {
  const { loadEnvConfig } = await import("@next/env");
  loadEnvConfig(process.cwd(), dev);
  // Imported after env is loaded so AWS clients see credentials from .env.local.
  const { default: next } = await import("next");
  const { handleVoiceConnection } = await import("./src/server/voice-session");

  const app = next({ dev, hostname, port });
  await app.prepare();
  const handle = app.getRequestHandler();
  const nextUpgrade = app.getUpgradeHandler();

  const server = createServer((req, res) => {
    void handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  wss.on("connection", handleVoiceConnection);

  server.on("upgrade", (req, socket, head) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname === "/api/voice") {
      if (!originAllowed(req.headers.origin, req.headers.host)) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
      return;
    }
    void nextUpgrade(req, socket, head);
  });

  server.listen(port, hostname, () => {
    console.log(`> FrontDesk AI ready on http://localhost:${port} (${dev ? "development" : "production"})`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
