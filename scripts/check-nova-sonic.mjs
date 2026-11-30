// Feasibility check: confirms your AWS account can run Amazon Nova 2 Sonic speech-to-speech with tool use.
// Usage: node --env-file=.env.local scripts/check-nova-sonic.mjs   (or: npm run check:nova)
import { randomUUID } from "node:crypto";
import {
  BedrockRuntimeClient,
  InvokeModelWithBidirectionalStreamCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { NodeHttp2Handler } from "@smithy/node-http-handler";

const MODEL = process.env.NOVA_SONIC_MODEL_ID ?? "amazon.nova-2-sonic-v1:0";
const client = new BedrockRuntimeClient({
  region: process.env.AWS_REGION ?? "us-east-1",
  requestHandler: new NodeHttp2Handler({ requestTimeout: 300000, sessionTimeout: 300000 }),
});

const prompt = randomUUID();
const queue = [];
let wake = null;
let closed = false;
const send = (event) => {
  queue.push({ chunk: { bytes: new TextEncoder().encode(JSON.stringify({ event })) } });
  wake?.();
};
async function* input() {
  while (true) {
    if (queue.length) { yield queue.shift(); continue; }
    if (closed) return;
    await new Promise((r) => (wake = r));
    wake = null;
  }
}

const textContent = (role, text, interactive = false) => {
  const name = randomUUID();
  send({ contentStart: { promptName: prompt, contentName: name, type: "TEXT", interactive, role, textInputConfiguration: { mediaType: "text/plain" } } });
  send({ textInput: { promptName: prompt, contentName: name, content: text } });
  send({ contentEnd: { promptName: prompt, contentName: name } });
};

send({ sessionStart: { inferenceConfiguration: { maxTokens: 1024, topP: 0.9, temperature: 0.7 } } });
send({
  promptStart: {
    promptName: prompt,
    textOutputConfiguration: { mediaType: "text/plain" },
    audioOutputConfiguration: { mediaType: "audio/lpcm", sampleRateHertz: 24000, sampleSizeBits: 16, channelCount: 1, voiceId: "tiffany", encoding: "base64", audioType: "SPEECH" },
    toolUseOutputConfiguration: { mediaType: "application/json" },
    toolConfiguration: {
      tools: [{
        toolSpec: {
          name: "check_availability",
          description: "Check open appointment slots for a given day.",
          inputSchema: { json: JSON.stringify({ type: "object", properties: { day: { type: "string" } }, required: ["day"] }) },
        },
      }],
    },
  },
});
textContent("SYSTEM", "You are the receptionist at Bright Smile Dental. Keep replies to one or two sentences. Always use check_availability before offering times.");

// Keep an audio input channel open with silence, as a real call would.
const audioName = randomUUID();
send({ contentStart: { promptName: prompt, contentName: audioName, type: "AUDIO", interactive: true, role: "USER", audioInputConfiguration: { mediaType: "audio/lpcm", sampleRateHertz: 16000, sampleSizeBits: 16, channelCount: 1, audioType: "SPEECH", encoding: "base64" } } });
const silence = Buffer.alloc(1024).toString("base64");
const silenceTimer = setInterval(() => send({ audioInput: { promptName: prompt, contentName: audioName, content: silence } }), 32);

setTimeout(() => textContent("USER", "Hi, do you have anything open on Tuesday for a cleaning?", true), 500);

const started = Date.now();
let audioBytes = 0;
let toolCalled = false;
let role = "";
const stop = () => {
  if (closed) return;
  clearInterval(silenceTimer);
  send({ contentEnd: { promptName: prompt, contentName: audioName } });
  send({ promptEnd: { promptName: prompt } });
  send({ sessionEnd: {} });
  closed = true;
  wake?.();
};
const hardStop = setTimeout(stop, 25000);

try {
  const res = await client.send(new InvokeModelWithBidirectionalStreamCommand({ modelId: MODEL, body: input() }));
  for await (const part of res.body) {
    if (part.internalServerException || part.validationException || part.modelStreamErrorException || part.throttlingException) {
      console.log("STREAM ERROR", JSON.stringify(part));
      break;
    }
    if (!part.chunk?.bytes) continue;
    const ev = JSON.parse(new TextDecoder().decode(part.chunk.bytes)).event ?? {};
    if (ev.contentStart) role = ev.contentStart.role;
    if (ev.textOutput) console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${role}: ${ev.textOutput.content}`);
    if (ev.audioOutput) audioBytes += Buffer.from(ev.audioOutput.content, "base64").length;
    if (ev.toolUse) {
      toolCalled = true;
      console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] TOOL ${ev.toolUse.toolName} ${ev.toolUse.content}`);
      const name = randomUUID();
      send({ contentStart: { promptName: prompt, contentName: name, interactive: false, type: "TOOL", role: "TOOL", toolResultInputConfiguration: { toolUseId: ev.toolUse.toolUseId, type: "TEXT", textInputConfiguration: { mediaType: "text/plain" } } } });
      send({ toolResult: { promptName: prompt, contentName: name, content: JSON.stringify({ day: "Tuesday", openSlots: ["10:00 AM", "2:30 PM", "4:00 PM"] }) } });
      send({ contentEnd: { promptName: prompt, contentName: name } });
    }
    if (ev.completionEnd && toolCalled && audioBytes > 0) {
      setTimeout(stop, 1500);
    }
  }
} catch (err) {
  console.log("ERROR", err.name, err.message);
} finally {
  clearTimeout(hardStop);
  clearInterval(silenceTimer);
  console.log(`toolCalled=${toolCalled} audioSeconds=${(audioBytes / 48000).toFixed(1)}`);
}
