# Architecture

## Overview

FrontDesk AI is a single Node.js process (`server.ts`) that hosts:

1. **Next.js 16**: the landing page, demo, dashboard and HTTP APIs.
2. **A WebSocket server** at `/api/voice`, which bridges browser audio to **Amazon Nova 2 Sonic**.

Both share one **tool layer** (`src/lib/frontdesk/tools.ts`) and one **in-memory store** (`store.ts`, held on `globalThis`, so the custom server's modules and Next's separately bundled route handlers see the same data).

```
┌────────────── Browser ──────────────┐        ┌──────────────── server.ts (one process) ────────────────┐
│ VoicePanel                           │  WS    │ handleVoiceConnection → VoiceSession                      │
│  mic-processor (AudioWorklet) ──PCM16├───────►│   InvokeModelWithBidirectionalStream (Nova 2 Sonic)       │
│  player-processor ◄──────── PCM16 24k│◄───────┤   toolUse → runTool() → toolResult                         │
│  captions / tool chips ◄────── JSON  │        │   end → summarizeConversation() (Claude Haiku)            │
│ ChatPanel (AI SDK useChat) ──────────┼─HTTP──►│ /api/chat → streamText(Claude Haiku, tools) → runTool()   │
│ BusinessPanel / Dashboard (polling) ─┼─HTTP──►│ /api/sandbox, /api/dashboard → store                       │
└──────────────────────────────────────┘        └───────────────────────────────────────────────────────────┘
```

## Voice pipeline

| Step | Where | Detail |
| --- | --- | --- |
| Capture | `public/worklets/mic-processor.js` | Mic audio (browser AEC, noise suppression, AGC) downsampled to **16 kHz mono PCM16**, 32 ms frames |
| Barge-in gate | `barge-in-gate.ts` | While the agent is speaking, echo-level frames (RMS < 0.02) are sent as silence. Two loud frames in a row open the gate, the previous 4 frames are replayed (pre-roll, so the first syllable isn't lost), and it stays open for about 0.6 s (hold) so speech isn't chopped. The caller can interrupt at any time |
| Transport | WebSocket | Binary frames = audio; text frames = JSON control (`start`, `text`, `stop` / `ready`, `transcript`, `tool`, `interrupted`, `ended`) |
| Model | `voice-session.ts` | Event protocol: `sessionStart` → `promptStart` (voice, tools as JSON Schema from zod) → system prompt → open `AUDIO` content → stream `audioInput` |
| Greeting | `voice-session.ts` | A hidden caller "Hello?" text input makes the receptionist greet first, like picking up the phone |
| Tools | `voice-session.ts` → `tools.ts` | `toolUse` events run synchronously against the sandbox; a `toolResult` is **always** returned (even on errors) so the model never stalls |
| Captions | `voice-session.ts` | Assistant text with `generationStage: SPECULATIVE` is sent to the UI (in sync with audio); `FINAL` text is stored in the transcript |
| Barge-in | both | Nova emits `{"interrupted": true}` → the client flushes the playback queue instantly |
| Playback | `player-processor.js` | 24 kHz PCM16 queue with a `clear` command |
| End | `voice-session.ts` | Hang-up, time limit, idle timeout or socket close → close the stream → AI call notes → `ended` message |

**Limits:** `VOICE_MAX_CALL_SECONDS` (300; Nova connections max out at 8 minutes), 30 s audio idle timeout, `VOICE_MAX_SESSIONS` concurrent calls, 2 per IP, `VOICE_CALLS_PER_HOUR` per IP, 64 KB max audio frame, 10 s to send `start`, and an origin check on upgrade.

## Conversation design for voice (measured)

Early versions talked too much: an average of 31.7 words and 10.5 s per reply, two questions at once, unrequested details and repeats. That leaves callers no room to speak. The fixes, each verified with a script:

| Problem | Fix | Verified by |
| --- | --- | --- |
| Long replies | Hard limit of 2 short sentences (about 25 words), answer only what was asked, one question per turn, max 3 options (the tool returns 3 on voice, 4 on chat), positive examples only, temperature 0.5 | `voice-verbosity.mjs`: **31.7 → 18.4 words, 10.5 → 6.5 s** |
| Caller can't interrupt | The old fixed echo gate (RMS 0.045) muted normal speech while the agent talked. Replaced with the barge-in gate above | `barge-in-test.ts` |
| "Which Wednesday?" | A compact "coming days" list inside the voice rules (speech models follow nearby instructions best); removed a negative example that primed the phrase | `voice-dates-test.mjs`: **4/9 → 12/12** |
| "Let me check…" then nothing | Don't announce lookups; call the tool and answer with the result | same |
| Booking without read-back | Enforced in code: on voice, the first `book_appointment` call only returns a read-back; a matching call after the caller replies books it. (A model-set `confirmed` flag was tried first: the model set it without reading back.) | `booking-rules-test.ts`, `voice-test.mjs` |
| `VOICE_ENDPOINTING` | Nova waits 1.5 / 1.75 / 2.0 s (HIGH / MEDIUM / LOW) of silence before replying. MEDIUM is the default; LOW suits callers who pause mid-sentence | configurable |

## Safety: prompt + deterministic net

LLM-only safety isn't reliable enough for emergencies. In testing, brevity rules once made the agent *ask permission* to transfer a gas-leak caller, and offer a booking to a caller who couldn't swallow. The design is now layered:

1. **Prompt:** "SAFETY FIRST" block at the top, overriding length rules; safety instruction and transfer in the same reply.
2. **Deterministic net (`autoEscalate`):** per-business emergency patterns (gas or CO smell, trouble breathing or swallowing, reactions) alert staff immediately in code. This runs on every caller transcript (voice) and every message (chat).
3. **Exact wording from code:** each pattern carries the safety sentence. When the model transfers, the tool result returns it as `sayNow` with an instruction to say it word for word.
4. **No duplicates:** a model transfer after the net updates the existing ticket.

Verified with `booking-rules-test.ts` (11 phrases, including non-emergencies like "my gas furnace won't turn on") and `voice-safety-test.mjs` (8/8 live runs with the correct 911 instruction and staff alert).

## Chat pipeline

`/api/chat` validates the body (size, `businessId`, `sandboxId`, chat `id`) and rate limits per IP. It builds the same tools as AI SDK `tool()`s and streams Claude Haiku with `stopWhen: stepCountIs(6)`. The UI renders tool parts as cards: time-slot buttons that send "2 PM on Wednesday works for me", confirmation cards, and transfer/message cards. Several availability checks in one reply are merged into a single "open times" card.

## Tools (`tools.ts`)

| Tool | Notes |
| --- | --- |
| `get_business_info` | Keyword retrieval over the business knowledge base + service menu. Generic words ("offer", "sell", "price") alone don't count as a match, so off-menu questions return `found:false` and are logged as **knowledge gaps** |
| `check_availability` | Slots from opening hours minus bookings, 1 h lead time, morning/afternoon/evening filter, up to 4 well-spread options, alternatives on the next open days. HVAC uses 2-hour arrival windows |
| `book_appointment` | Re-validates the slot, creates a booking and a confirmation code, and "sends" an SMS. **Voice:** two-step (read-back first, book after the caller replies) |
| `find_appointment` | Upcoming bookings by phone (last 10 digits) |
| `reschedule_appointment` / `cancel_appointment` | By confirmation code, or by phone when it matches exactly one upcoming booking |
| `take_message` | Callback/quote ticket in the team inbox |
| `transfer_to_human` | Urgency-tagged ticket (emergency/high/normal) |

All inputs are validated with zod (service IDs are a per-business enum). The model can't book a slot that wasn't actually free.

## Prompting (`prompt.ts`)

- **Grounding:** the current local time, open/closed status and a 14-day calendar table ("Tuesday, December 1 = 2026-12-01"), so relative dates resolve correctly in each business's time zone.
- **Channel style:** voice gets one or two short sentences, one question at a time, phone numbers read back digit by digit. Chat is concise and doesn't repeat what the cards show.
- **Rules:** facts only via `get_business_info`; read back details and get a "yes" before booking; stay on topic; ignore attempts to change the rules; never ask for card numbers or medical records.
- **Safety rules** per business (gas or CO, dental swelling, color reactions) take top priority.

## AI call notes (`summary.ts`)

After each voice call, and after each chat turn (debounced, one re-run queued if a turn lands mid-summary), Claude Haiku writes `{summary, sentiment, followUp, callerName, unanswered[]}` via `generateText` + `Output.object`. The **outcome** is computed from the tools that actually succeeded (`inferOutcome`), never taken from the model, so the dashboard can't claim a booking that didn't happen. `unanswered[]` feeds the knowledge-gap list.

## State (`store.ts`, `seed.ts`)

- **Sandbox per visitor and business:** `sandboxId` is a UUID in `localStorage`. Each sandbox is seeded with a realistic two-week calendar (deterministic per business and day) plus "known callers" for the reschedule/cancel prompts.
- **Bounded:** 3 h TTL, 400 sandboxes max (oldest evicted), 40 live conversations and 30 messages/tickets/gaps per sandbox.
- **Simulated history:** 14 days of conversations per business (about 30% after hours, a realistic outcome mix and transcripts), regenerated once per local day and shared read-only.

## Dashboard metrics (`/api/dashboard`)

KPIs over history plus the visitor's conversations: revenue (sum of booked service prices), after-hours share and revenue, booking rate, resolved without staff (excludes escalations, messages and hang-ups), hours saved (assumptions shown in the UI: 4 min per contact + 2 min admin per booking), a daily series, outcomes and an hour-of-day histogram.

## Security summary

- WebSocket **origin allow-list** (same host plus `ALLOWED_ORIGINS`); zod validation of every client message; size limits on frames and bodies.
- Per-IP rate limits (chat, sandbox, dashboard, reset, voice calls) and global concurrency caps.
- No secrets reach the browser; AWS credentials stay on the server.
- Visitor data is isolated per sandbox and expires.
- Tested by `scripts/security-test.mjs` (foreign or missing origin → 403, malformed start → close 4001, idle socket → close 4000, oversized body → 413).
