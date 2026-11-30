import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import {
  BedrockRuntimeClient,
  InvokeModelWithBidirectionalStreamCommand,
  type InvokeModelWithBidirectionalStreamInput,
} from "@aws-sdk/client-bedrock-runtime";
import { NodeHttp2Handler } from "@smithy/node-http-handler";
import type { WebSocket } from "ws";
import { z } from "zod";
import { VOICE_MODEL_ID } from "@/lib/bedrock";
import { getBusiness, isBusinessId } from "@/lib/frontdesk/businesses";
import { buildSystemPrompt } from "@/lib/frontdesk/prompt";
import { addConversation, getSandbox, isSandboxId, recordGaps } from "@/lib/frontdesk/store";
import { summarizeConversation } from "@/lib/frontdesk/summary";
import { isOpenNow } from "@/lib/frontdesk/time";
import { autoEscalate, buildToolSpecs, runTool, TOOL_LABELS, type ToolContext, type ToolName } from "@/lib/frontdesk/tools";
import type { Business, Conversation, Sandbox } from "@/lib/frontdesk/types";

const MAX_CALL_MS = Number(process.env.VOICE_MAX_CALL_SECONDS ?? 300) * 1000;
const IDLE_MS = 30_000;
const MAX_SESSIONS = Number(process.env.VOICE_MAX_SESSIONS ?? 8);
const MAX_PER_IP = 2;
const CALLS_PER_IP_PER_HOUR = Number(process.env.VOICE_CALLS_PER_HOUR ?? 15);
const MAX_AUDIO_FRAME = 64 * 1024;

const active = new Set<VoiceSession>();
const callLog = new Map<string, number[]>();

let client: BedrockRuntimeClient | null = null;
function bedrockClient() {
  client ??= new BedrockRuntimeClient({
    region: process.env.AWS_REGION ?? "us-east-1",
    requestHandler: new NodeHttp2Handler({ requestTimeout: MAX_CALL_MS + 60_000, sessionTimeout: MAX_CALL_MS + 60_000, disableConcurrentStreams: false }),
  });
  return client;
}

export function clientIp(req: IncomingMessage): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
  return first || req.socket.remoteAddress || "unknown";
}

/** Returns a reason string if this IP may not start another call right now. */
function admissionError(ip: string): string | null {
  if (active.size >= MAX_SESSIONS) return "All demo lines are busy right now. Please try again in a minute, or use chat.";
  if ([...active].filter((s) => s.ip === ip).length >= MAX_PER_IP) return "You already have a call open in another tab.";
  const now = Date.now();
  const recent = (callLog.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= CALLS_PER_IP_PER_HOUR) return "You've reached the demo call limit for this hour. Chat is still available.";
  recent.push(now);
  callLog.set(ip, recent);
  if (callLog.size > 5000) for (const [k, v] of callLog) if (now - (v.at(-1) ?? 0) > 3_600_000) callLog.delete(k);
  return null;
}

const StartMessage = z.object({
  type: z.literal("start"),
  businessId: z.string(),
  sandboxId: z.string(),
});
const ClientMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string().min(1).max(500) }),
  z.object({ type: z.literal("stop") }),
]);

type InputChunk = InvokeModelWithBidirectionalStreamInput;

class VoiceSession {
  private readonly prompt = randomUUID();
  private readonly audioContent = randomUUID();
  private queue: InputChunk[] = [];
  private wake: (() => void) | null = null;
  private inputClosed = false;
  private ended = false;
  private lastAudioAt = Date.now();
  private timers: NodeJS.Timeout[] = [];
  private role = "";
  private stage = "";
  private readonly ctx: ToolContext;
  private readonly conversation: Conversation;

  constructor(
    private readonly ws: WebSocket,
    readonly ip: string,
    private readonly business: Business,
    private readonly box: Sandbox,
  ) {
    this.conversation = {
      id: randomUUID(),
      channel: "voice",
      startedAt: Date.now(),
      afterHours: !isOpenNow(business),
      transcript: [],
      actions: [],
      valueUsd: 0,
      live: true,
    };
    addConversation(box, this.conversation);
    this.ctx = { business, box, conversation: this.conversation };
  }

  private send(event: Record<string, unknown>) {
    if (this.inputClosed) return;
    this.queue.push({ chunk: { bytes: new TextEncoder().encode(JSON.stringify({ event })) } });
    this.wake?.();
  }

  private async *input(): AsyncGenerator<InputChunk> {
    while (true) {
      const next = this.queue.shift();
      if (next) {
        yield next;
        continue;
      }
      if (this.inputClosed) return;
      await new Promise<void>((resolve) => (this.wake = resolve));
      this.wake = null;
    }
  }

  private emit(message: Record<string, unknown>) {
    if (this.ws.readyState === this.ws.OPEN) this.ws.send(JSON.stringify(message));
  }

  private text(role: "SYSTEM" | "USER", content: string, interactive: boolean) {
    const contentName = randomUUID();
    this.send({ contentStart: { promptName: this.prompt, contentName, type: "TEXT", interactive, role, textInputConfiguration: { mediaType: "text/plain" } } });
    this.send({ textInput: { promptName: this.prompt, contentName, content } });
    this.send({ contentEnd: { promptName: this.prompt, contentName } });
  }

  async start() {
    const specs = buildToolSpecs(this.business);
    const endpointing = ["HIGH", "MEDIUM", "LOW"].includes(process.env.VOICE_ENDPOINTING ?? "") ? process.env.VOICE_ENDPOINTING : "MEDIUM";
    // Lower temperature keeps replies short and on-rule; maxTokens is a backstop against monologues.
    this.send({ sessionStart: { inferenceConfiguration: { maxTokens: 512, topP: 0.9, temperature: 0.5 }, turnDetectionConfiguration: { endpointingSensitivity: endpointing } } });
    this.send({
      promptStart: {
        promptName: this.prompt,
        textOutputConfiguration: { mediaType: "text/plain" },
        audioOutputConfiguration: { mediaType: "audio/lpcm", sampleRateHertz: 24000, sampleSizeBits: 16, channelCount: 1, voiceId: this.business.voiceId, encoding: "base64", audioType: "SPEECH" },
        toolUseOutputConfiguration: { mediaType: "application/json" },
        toolConfiguration: {
          tools: Object.entries(specs).map(([name, spec]) => ({
            toolSpec: { name, description: spec.description, inputSchema: { json: JSON.stringify(z.toJSONSchema(spec.schema)) } },
          })),
          toolChoice: { auto: {} },
        },
      },
    });
    this.text("SYSTEM", buildSystemPrompt(this.business, "voice"), false);
    this.send({
      contentStart: {
        promptName: this.prompt,
        contentName: this.audioContent,
        type: "AUDIO",
        interactive: true,
        role: "USER",
        audioInputConfiguration: { mediaType: "audio/lpcm", sampleRateHertz: 16000, sampleSizeBits: 16, channelCount: 1, audioType: "SPEECH", encoding: "base64" },
      },
    });
    // A caller's "Hello?" prompts the receptionist's greeting, like picking up the phone.
    this.text("USER", "Hello?", true);

    this.timers.push(setTimeout(() => this.end("time-limit"), MAX_CALL_MS));
    this.timers.push(
      setInterval(() => {
        if (Date.now() - this.lastAudioAt > IDLE_MS) this.end("idle");
      }, 5000),
    );
    this.emit({ type: "ready", conversationId: this.conversation.id, maxSeconds: MAX_CALL_MS / 1000, receptionist: this.business.receptionistName });

    try {
      const response = await bedrockClient().send(
        new InvokeModelWithBidirectionalStreamCommand({ modelId: VOICE_MODEL_ID, body: this.input() }),
      );
      for await (const part of response.body ?? []) {
        if (this.ended) break;
        if ("chunk" in part && part.chunk?.bytes) {
          this.onModelEvent(JSON.parse(new TextDecoder().decode(part.chunk.bytes)).event ?? {});
        } else {
          console.error("[voice stream error]", JSON.stringify(part).slice(0, 500));
          this.emit({ type: "error", message: "The voice model returned an error. Please try again." });
          break;
        }
      }
    } catch (error) {
      if (!this.ended) {
        console.error("[voice error]", error);
        this.emit({ type: "error", message: friendlyVoiceError(error) });
      }
    } finally {
      await this.end("model-closed");
    }
  }

  private onModelEvent(ev: Record<string, Record<string, unknown>>) {
    if (ev.contentStart) {
      this.role = String(ev.contentStart.role ?? "");
      const extra = ev.contentStart.additionalModelFields;
      this.stage = typeof extra === "string" ? (JSON.parse(extra).generationStage ?? "") : "";
      return;
    }
    if (ev.textOutput) {
      const content = String(ev.textOutput.content ?? "");
      if (/^\s*\{\s*"interrupted"\s*:\s*true\s*\}\s*$/.test(content)) {
        this.emit({ type: "interrupted" });
        return;
      }
      if (this.role === "USER") {
        this.conversation.transcript.push({ role: "caller", text: content, at: Date.now() });
        this.emit({ type: "transcript", role: "caller", text: content });
        this.safetyNet(content);
      } else if (this.role === "ASSISTANT") {
        // Speculative text arrives in sync with the audio; the final text is what was actually said.
        if (this.stage === "SPECULATIVE") this.emit({ type: "transcript", role: "agent", text: content });
        else this.conversation.transcript.push({ role: "agent", text: content, at: Date.now() });
      }
      return;
    }
    if (ev.audioOutput) {
      if (this.ws.readyState === this.ws.OPEN) this.ws.send(Buffer.from(String(ev.audioOutput.content), "base64"));
      return;
    }
    if (ev.toolUse) {
      const name = String(ev.toolUse.toolName) as ToolName;
      let input: unknown = {};
      try {
        input = JSON.parse(String(ev.toolUse.content || "{}"));
      } catch {
        input = {};
      }
      const output = runTool(name, input, this.ctx);
      // A booking awaiting the caller's "yes" isn't an action worth showing.
      if (!output.needsConfirmation) {
        this.conversation.transcript.push({ role: "tool", text: TOOL_LABELS[name] ?? name, at: Date.now() });
        this.emit({ type: "tool", status: "done", name, label: TOOL_LABELS[name] ?? name, input, output });
      }
      const contentName = randomUUID();
      this.send({
        contentStart: {
          promptName: this.prompt,
          contentName,
          interactive: false,
          type: "TOOL",
          role: "TOOL",
          toolResultInputConfiguration: { toolUseId: ev.toolUse.toolUseId, type: "TEXT", textInputConfiguration: { mediaType: "text/plain" } },
        },
      });
      this.send({ toolResult: { promptName: this.prompt, contentName, content: JSON.stringify(output) } });
      this.send({ contentEnd: { promptName: this.prompt, contentName } });
    }
  }

  /** Alerts staff immediately when the caller describes an emergency, even if the model doesn't escalate. */
  private safetyNet(callerText: string) {
    if (!autoEscalate(this.ctx, callerText)) return;
    this.conversation.transcript.push({ role: "tool", text: "Emergency alert sent to staff", at: Date.now() });
    this.emit({ type: "tool", status: "done", name: "transfer_to_human", label: "Emergency alert sent to staff", input: { auto: true }, output: { ok: true } });
  }

  audio(frame: Buffer) {
    if (this.ended || frame.length === 0 || frame.length > MAX_AUDIO_FRAME) return;
    this.lastAudioAt = Date.now();
    this.send({ audioInput: { promptName: this.prompt, contentName: this.audioContent, content: frame.toString("base64") } });
  }

  typed(text: string) {
    if (this.ended) return;
    this.conversation.transcript.push({ role: "caller", text, at: Date.now() });
    this.safetyNet(text);
    this.text("USER", text, true);
  }

  async end(reason: string) {
    if (this.ended) return;
    this.ended = true;
    active.delete(this);
    this.timers.forEach(clearTimeout);
    this.send({ contentEnd: { promptName: this.prompt, contentName: this.audioContent } });
    this.send({ promptEnd: { promptName: this.prompt } });
    this.send({ sessionEnd: {} });
    this.inputClosed = true;
    this.wake?.();

    this.conversation.endedAt = Date.now();
    this.emit({ type: "ending", reason });
    await summarizeConversation(this.conversation, this.business.name, (qs) => recordGaps(this.box, qs));
    this.conversation.live = false;
    this.emit({
      type: "ended",
      reason,
      conversation: {
        id: this.conversation.id,
        summary: this.conversation.summary,
        outcome: this.conversation.outcome,
        sentiment: this.conversation.sentiment,
        followUp: this.conversation.followUp,
        valueUsd: this.conversation.valueUsd,
        durationSec: Math.round((this.conversation.endedAt - this.conversation.startedAt) / 1000),
      },
    });
    if (this.ws.readyState === this.ws.OPEN) this.ws.close(1000, reason);
  }

  static register(session: VoiceSession) {
    active.add(session);
  }
}

function friendlyVoiceError(error: unknown): string {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/AccessDenied|not authorized|don't have access/i.test(text)) return "This AWS account doesn't have access to Amazon Nova 2 Sonic. Enable it in the Bedrock console.";
  if (/credential|security token|signature/i.test(text)) return "AWS credentials are missing or invalid on the server.";
  if (/Throttl|Too many/i.test(text)) return "The voice model is busy right now. Please try again in a moment.";
  return "The voice connection dropped. Please start the call again.";
}

/** Wires a browser WebSocket to a Nova Sonic session. Protocol: JSON control frames + binary PCM16 audio. */
export function handleVoiceConnection(ws: WebSocket, req: IncomingMessage) {
  const ip = clientIp(req);
  let session: VoiceSession | null = null;
  const startTimer = setTimeout(() => ws.close(4000, "start timeout"), 10_000);

  ws.on("message", (data, isBinary) => {
    if (isBinary) {
      session?.audio(Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer));
      return;
    }
    let message: unknown;
    try {
      message = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (!session) {
      const start = StartMessage.safeParse(message);
      if (!start.success || !isBusinessId(start.data.businessId) || !isSandboxId(start.data.sandboxId)) {
        ws.send(JSON.stringify({ type: "error", message: "Invalid start message." }));
        ws.close(4001, "bad start");
        return;
      }
      clearTimeout(startTimer);
      const denied = admissionError(ip);
      if (denied) {
        ws.send(JSON.stringify({ type: "error", message: denied }));
        ws.close(4029, "limited");
        return;
      }
      const business = getBusiness(start.data.businessId);
      session = new VoiceSession(ws, ip, business, getSandbox(start.data.sandboxId, business.id));
      VoiceSession.register(session);
      void session.start();
      return;
    }
    const parsed = ClientMessage.safeParse(message);
    if (!parsed.success) return;
    if (parsed.data.type === "text") session.typed(parsed.data.text);
    if (parsed.data.type === "stop") void session.end("caller-hung-up");
  });

  ws.on("close", () => {
    clearTimeout(startTimer);
    void session?.end("disconnected");
  });
  ws.on("error", () => void session?.end("socket-error"));
}

export function voiceStats() {
  return { activeCalls: active.size };
}

// Lets Next.js route handlers (bundled separately, same process) report live call counts.
(globalThis as typeof globalThis & { __frontdeskVoice?: { activeCalls: () => number } }).__frontdeskVoice = {
  activeCalls: () => active.size,
};
