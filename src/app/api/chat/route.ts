import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  toUIMessageStream,
  zodSchema,
  type ToolSet,
  type UIMessage,
} from "ai";
import type { z } from "zod";
import { bedrock, CHAT_MODEL_ID } from "@/lib/bedrock";
import { getBusiness, isBusinessId } from "@/lib/frontdesk/businesses";
import { friendlyError, jsonError, rateLimited } from "@/lib/frontdesk/http";
import { buildSystemPrompt } from "@/lib/frontdesk/prompt";
import { addConversation, getSandbox, isSandboxId, recordGaps } from "@/lib/frontdesk/store";
import { summarizeConversation } from "@/lib/frontdesk/summary";
import { isOpenNow } from "@/lib/frontdesk/time";
import { autoEscalate, buildToolSpecs, runTool, type ToolContext } from "@/lib/frontdesk/tools";
import type { Conversation, Sandbox } from "@/lib/frontdesk/types";

export const maxDuration = 60;

const MAX_BODY_BYTES = 200_000;
const MAX_HISTORY = 24;
// One summary at a time per conversation; a turn that finishes mid-summary schedules exactly one re-run.
const summaryState = new WeakMap<Conversation, { running: boolean; dirty: boolean }>();

function scheduleSummary(conv: Conversation, businessName: string, box: Sandbox) {
  const state = summaryState.get(conv) ?? { running: false, dirty: false };
  summaryState.set(conv, state);
  if (state.running) {
    state.dirty = true;
    return;
  }
  state.running = true;
  void summarizeConversation(conv, businessName, (qs) => recordGaps(box, qs)).finally(() => {
    state.running = false;
    if (state.dirty) {
      state.dirty = false;
      scheduleSummary(conv, businessName, box);
    }
  });
}

const textOf = (m: UIMessage) =>
  m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .trim();

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return jsonError("Request body too large", 413);
  let body: { id?: unknown; messages?: unknown; businessId?: unknown; sandboxId?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError("Request body must be valid JSON");
  }
  const { id, messages, businessId, sandboxId } = body;
  if (!isBusinessId(businessId)) return jsonError("Unknown businessId");
  if (!isSandboxId(sandboxId)) return jsonError("Invalid sandboxId");
  if (typeof id !== "string" || id.length > 100) return jsonError("Invalid chat id");
  if (!Array.isArray(messages) || messages.length === 0) return jsonError("`messages` must be a non-empty array");
  const limited = rateLimited(req);
  if (limited) return limited;

  const business = getBusiness(businessId);
  const box = getSandbox(sandboxId, business.id);
  let conversation = box.conversations.find((c) => c.id === id);
  if (!conversation) {
    conversation = { id, channel: "chat", startedAt: Date.now(), afterHours: !isOpenNow(business), transcript: [], actions: [], valueUsd: 0, live: true };
    addConversation(box, conversation);
  }
  const uiMessages = (messages as UIMessage[]).slice(-MAX_HISTORY);
  conversation.transcript = uiMessages
    .map((m) => ({ role: m.role === "user" ? ("caller" as const) : ("agent" as const), text: textOf(m), at: Date.now() }))
    .filter((t) => t.text);

  const ctx: ToolContext = { business, box, conversation };
  const lastUser = [...uiMessages].reverse().find((m) => m.role === "user");
  if (lastUser) autoEscalate(ctx, textOf(lastUser));
  const tools: ToolSet = Object.fromEntries(
    Object.entries(buildToolSpecs(business)).map(([name, spec]) => [
      name,
      tool({
        description: spec.description,
        inputSchema: zodSchema(spec.schema as z.ZodType<Record<string, unknown>>),
        execute: async (input: unknown) => runTool(name, input, ctx),
      }),
    ]),
  );

  let modelMessages;
  try {
    modelMessages = await convertToModelMessages(uiMessages, { tools, ignoreIncompleteToolCalls: true });
  } catch {
    return jsonError("`messages` are not valid UI messages");
  }

  const result = streamText({
    model: bedrock(CHAT_MODEL_ID),
    system: buildSystemPrompt(business, "chat"),
    messages: modelMessages,
    tools,
    stopWhen: stepCountIs(6),
    maxRetries: 3,
    abortSignal: req.signal,
    onFinish: ({ text }) => {
      const conv = conversation;
      conv.endedAt = Date.now();
      conv.live = false;
      if (text.trim()) conv.transcript.push({ role: "agent", text: text.trim(), at: Date.now() });
      scheduleSummary(conv, business.name, box);
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream, tools, onError: friendlyError }),
  });
}
