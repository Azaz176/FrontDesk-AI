import { getBusiness } from "./businesses";
import { seedAppointments, seedHistory } from "./seed";
import { localNow } from "./time";
import type { BusinessId, Conversation, Sandbox } from "./types";

const SANDBOX_TTL_MS = 3 * 60 * 60 * 1000;
const MAX_SANDBOXES = 400;
const MAX_LIVE_CONVERSATIONS = 40;

interface StoreState {
  sandboxes: Map<string, Sandbox>;
  history: Map<BusinessId, { day: string; conversations: Conversation[] }>;
}

// Shared across the custom voice server and Next.js route handlers, which run in one Node process.
const g = globalThis as typeof globalThis & { __frontdeskStore?: StoreState };
const state: StoreState = (g.__frontdeskStore ??= { sandboxes: new Map(), history: new Map() });

export const isSandboxId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value);

function evict(now: number) {
  for (const [key, box] of state.sandboxes) {
    if (now - box.touchedAt > SANDBOX_TTL_MS) state.sandboxes.delete(key);
  }
  while (state.sandboxes.size >= MAX_SANDBOXES) {
    const oldest = [...state.sandboxes.values()].sort((a, b) => a.touchedAt - b.touchedAt)[0];
    if (!oldest) break;
    state.sandboxes.delete(oldest.key);
  }
}

/** Each visitor gets a private, seeded copy of the business so demo bookings never leak between people. */
export function getSandbox(sandboxId: string, businessId: BusinessId): Sandbox {
  const key = `${sandboxId}:${businessId}`;
  const now = Date.now();
  let box = state.sandboxes.get(key);
  if (!box) {
    evict(now);
    box = {
      key,
      businessId,
      createdAt: now,
      touchedAt: now,
      appointments: seedAppointments(getBusiness(businessId), now),
      conversations: [],
      messages: [],
      tickets: [],
      gaps: [],
    };
    state.sandboxes.set(key, box);
  }
  box.touchedAt = now;
  return box;
}

export function resetSandbox(sandboxId: string, businessId: BusinessId): Sandbox {
  state.sandboxes.delete(`${sandboxId}:${businessId}`);
  return getSandbox(sandboxId, businessId);
}

export function addConversation(box: Sandbox, conversation: Conversation) {
  box.conversations.unshift(conversation);
  if (box.conversations.length > MAX_LIVE_CONVERSATIONS) box.conversations.length = MAX_LIVE_CONVERSATIONS;
}

/** Adds questions the AI couldn't answer, skipping near-duplicates already recorded. */
export function recordGaps(box: Sandbox, questions: string[]) {
  const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  for (const question of questions) {
    const n = norm(question);
    if (!n || box.gaps.some((g) => norm(g.question).includes(n) || n.includes(norm(g.question)))) continue;
    box.gaps.unshift({ question: question.slice(0, 200), at: Date.now() });
  }
  if (box.gaps.length > 30) box.gaps.length = 30;
}

/** Simulated 14-day history, regenerated once per local day. */
export function getHistory(businessId: BusinessId): Conversation[] {
  const business = getBusiness(businessId);
  const day = localNow(business.timeZone).date;
  const cached = state.history.get(businessId);
  if (cached?.day === day) return cached.conversations;
  const conversations = seedHistory(business);
  state.history.set(businessId, { day, conversations });
  return conversations;
}

export function storeStats() {
  return { sandboxes: state.sandboxes.size };
}
