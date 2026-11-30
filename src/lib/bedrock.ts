import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";

export const bedrock = createAmazonBedrock({
  region: process.env.AWS_REGION ?? "us-east-1",
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
});

/** Website chat agent. Haiku is fast and cheap enough for a receptionist; override for Sonnet. */
export const CHAT_MODEL_ID =
  process.env.BEDROCK_CHAT_MODEL_ID ?? process.env.BEDROCK_SUBAGENT_MODEL_ID ?? "global.anthropic.claude-haiku-4-5-20251001-v1:0";

/** Post-call notes (summary, outcome, sentiment). */
export const NOTES_MODEL_ID = process.env.BEDROCK_NOTES_MODEL_ID ?? CHAT_MODEL_ID;

export const VOICE_MODEL_ID = process.env.NOVA_SONIC_MODEL_ID ?? "amazon.nova-2-sonic-v1:0";
