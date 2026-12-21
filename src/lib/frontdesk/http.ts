const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_MINUTE ?? 20);
const hits = new Map<string, number[]>();

export const jsonError = (message: string, status = 400) => Response.json({ error: message }, { status });

export function clientIp(req: Request): string {
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

/** In-memory sliding-window limiter so a public demo can't run up the Bedrock bill. */
export function rateLimited(req: Request, bucket = "chat", limit = RATE_LIMIT): Response | null {
  if (!limit) return null;
  const key = `${bucket}:${clientIp(req)}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= limit) return jsonError("Rate limit reached. Please wait a minute and try again.", 429);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) for (const [k, times] of hits) if (now - (times.at(-1) ?? 0) > 60_000) hits.delete(k);
  return null;
}

/** Maps provider errors to messages that are safe to show in the UI. */
export function friendlyError(error: unknown): string {
  console.error("[agent error]", error);
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/UnrecognizedClient|InvalidSignature|security token|credential/i.test(text)) return "AWS credentials are missing or invalid on the server.";
  if (/AccessDenied|don't have access|not authorized/i.test(text)) return "This AWS account doesn't have access to the configured Bedrock model.";
  if (/Throttl|Too many requests/i.test(text)) return "The assistant is busy right now. Please retry in a few seconds.";
  return "Something went wrong. Please try again.";
}
