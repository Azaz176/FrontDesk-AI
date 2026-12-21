import { generateText, Output } from "ai";
import { z } from "zod";
import { bedrock, NOTES_MODEL_ID } from "@/lib/bedrock";
import type { Conversation, Outcome } from "./types";

/** Rule-based outcome from the actions taken; used as a fallback and as a hint for the model. */
export function inferOutcome(conversation: Conversation): Outcome {
  const done = (tool: string) => conversation.actions.some((a) => a.tool === tool && a.ok);
  if (done("transfer_to_human")) return "escalated";
  if (done("book_appointment")) return "booked";
  if (done("reschedule_appointment")) return "rescheduled";
  if (done("cancel_appointment")) return "cancelled";
  if (done("take_message")) return "message";
  return conversation.transcript.some((t) => t.role === "caller") ? "answered" : "abandoned";
}

/** Writes the post-call notes an owner reads on the dashboard. Falls back to rules if the model fails. */
export async function summarizeConversation(conversation: Conversation, businessName: string, onGaps?: (questions: string[]) => void) {
  const fallback = inferOutcome(conversation);
  const transcript = conversation.transcript
    .filter((t) => t.role !== "tool")
    .map((t) => `${t.role === "caller" ? "Customer" : "Receptionist"}: ${t.text}`)
    .join("\n")
    .slice(-12_000);
  if (!transcript.includes("Customer:")) {
    conversation.outcome = "abandoned";
    conversation.summary = "The caller hung up before saying anything.";
    conversation.sentiment = "neutral";
    return;
  }
  const actions = conversation.actions.map((a) => `${a.tool} ${a.ok ? "succeeded" : "failed"}`).join(", ") || "none";

  try {
    const outcome = fallback;
    const { output } = await generateText({
      model: bedrock(NOTES_MODEL_ID),
      maxRetries: 2,
      output: Output.object({
        schema: z.object({
          summary: z.string().describe("One or two sentences for the business owner: who, what they needed, what happened"),
          sentiment: z.enum(["positive", "neutral", "negative"]),
          followUp: z.string().nullable().describe("A concrete task for staff, or null if nothing is needed"),
          callerName: z.string().nullable(),
          unanswered: z
            .array(z.string())
            .describe("Customer questions the receptionist could not answer with specific business information (e.g. a service or policy it had no info on). Empty if none."),
        }),
      }),
      prompt: `Write post-conversation notes for the owner of ${businessName}.
Channel: ${conversation.channel === "voice" ? "phone call" : "website chat (say 'chatted', not 'called')"}.
Actions that actually succeeded or failed: ${actions}.
Verified outcome: ${outcome}. Only say something was booked, rescheduled or cancelled if the matching action succeeded.

Transcript:
${transcript}`,
    });
    conversation.summary = output.summary;
    // Outcomes come from executed actions, never from the model's reading of the transcript.
    conversation.outcome = outcome;
    conversation.sentiment = output.sentiment;
    conversation.followUp = output.followUp && !/^(none|n\/a|no follow)/i.test(output.followUp.trim()) ? output.followUp : undefined;
    conversation.callerName ??= output.callerName ?? undefined;
    if (output.unanswered.length) onGaps?.(output.unanswered.slice(0, 3));
  } catch (error) {
    console.error("[summary error]", error instanceof Error ? error.message : error);
    conversation.outcome = fallback;
    conversation.summary ??= `Conversation ended (${fallback}).`;
    conversation.sentiment ??= "neutral";
  }
}
