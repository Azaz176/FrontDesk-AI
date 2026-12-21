# FrontDesk AI: an AI receptionist that never misses a customer

A working AI receptionist for service businesses (clinics, salons, home services). It answers **phone-style voice calls** and **website chat** 24/7, books, reschedules and cancels appointments in a live calendar, answers questions from the business's own information, hands emergencies to staff, and gives the owner a dashboard showing what it earned.

Built as a client-facing portfolio project: a non-technical business owner can open it, *talk to it*, and watch their calendar fill up.

| Page | What it shows |
| --- | --- |
| `/` | Landing page: the problem (missed calls), how it works, an interactive **ROI calculator** and a call to action |
| `/demo` | **Live demo**: call or chat with the receptionist for a dental clinic, HVAC company or hair salon, and watch the business side (calendar, SMS confirmations, team inbox) update in real time |
| `/dashboard` | **Owner dashboard**: revenue booked by AI, after-hours demand, outcomes, AI-written call notes, follow-ups and questions the AI couldn't answer |

## Highlights

- **Real-time voice** with Amazon Nova 2 Sonic (speech-to-speech): about 2 s to greet, natural turn-taking, barge-in (interrupting the agent), live captions.
- **Phone-length replies:** about 18 words, 6 s on average (measured; down from 32 words and 10.5 s). One question per turn, at most 3 options, no unrequested details. You can talk over the agent at any time.
- **Voice bookings are read back before they're made:** enforced in code, not just in the prompt, so a misheard name or number gets caught.
- **Same agent on chat** using Claude Haiku 4.5, with interactive cards (tap-to-book time slots, confirmation cards).
- **Real actions, not just talk:** 8 tools (business info lookup, availability, book, find, reschedule, cancel, take a message, transfer to staff), shared by voice and chat.
- **Doesn't guess:** facts come only from the business knowledge base. Unknown questions get an honest answer, an offer to take a message, and appear on the dashboard as *knowledge gaps*.
- **Safety rules per industry, with a deterministic safety net:** for example, a gas smell gets "leave the house, call 911 and the gas company". Emergency phrases alert staff in code even if the model doesn't, and the exact safety sentence is supplied by code.
- **AI call notes:** summary, sentiment and follow-up task after every conversation. The outcome (booked, cancelled and so on) comes from the actions actually taken, never from the model's opinion.
- **Private sandbox per visitor:** each browser gets its own seeded copy of the business, so demo bookings never leak between visitors.
- **Public-demo guardrails:** call length, concurrent and hourly call limits, chat rate limiting, a WebSocket origin check, payload limits and prompt-injection resistance.

## How it works

```
Browser                                   One Node.js process (server.ts)
┌──────────────────────────┐   WebSocket  ┌───────────────────────────────────────────────┐
│ Mic → AudioWorklet 16kHz ├─────────────►│ /api/voice  VoiceSession ──► Amazon Nova 2 Sonic│
│ Speaker ◄ AudioWorklet   │◄─────────────┤   (bidirectional stream, tool use)             │
│ Live captions, tool chips│  PCM + JSON  │                │                               │
├──────────────────────────┤              │                ▼                               │
│ Website chat (useChat)   ├──── HTTP ───►│ /api/chat ──► Claude Haiku ──► tools.ts ◄──────┘
│ Calendar / SMS / inbox   │◄── polling ──┤ /api/sandbox  /api/dashboard     │
└──────────────────────────┘              │                    in-memory store (per-visitor sandbox)
                                          │ post-conversation notes: Claude Haiku (structured output)
                                          └───────────────────────────────────────────────┘
```

Next.js and the voice WebSocket run in **one long-lived Node process** (a custom server), so voice and chat share the same tools and state. More detail: [docs/architecture.md](docs/architecture.md).

## Tech stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · Vercel AI SDK 7 · AWS Bedrock (Amazon Nova 2 Sonic, Claude Haiku 4.5) · `ws` · Web Audio AudioWorklets · framer-motion · zod

## Quick start

**Prerequisites:** Node.js 22+ and an AWS account with Bedrock access to **Amazon Nova 2 Sonic** and **Claude Haiku 4.5** in `us-east-1`.

```bash
npm install
cp .env.example .env.local      # then fill in your AWS keys
npm run check:nova              # optional: confirms your account can run Nova 2 Sonic with tools
npm run dev                     # http://localhost:3000
```

Open <http://localhost:3000/demo>, click **Call Ava** and allow the microphone. Headphones give the best experience. `localhost` counts as a secure origin, so the microphone works locally without HTTPS.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Custom server (Next.js + voice WebSocket) in development mode |
| `npm run build` / `npm start` | Production build / production server (`PORT` env, default 3000) |
| `npm run check` | Typecheck, ESLint, and all offline unit tests (`test:unit`) |
| `npm run check:nova` | Checks that your AWS account can stream with Nova 2 Sonic and call tools |
| `npm run test:unit` | 48 offline checks: knowledge lookup (answer vs knowledge gap), voice read-back booking rule, emergency safety net, barge-in mic gate |
| `npm run test:api` | 12 end-to-end checks against a running server: booking via chat, calendar and SMS, dashboard notes, knowledge gaps, cancel by phone, prompt injection, input validation |
| `npm run test:voice` | Full voice call over the WebSocket: greeting, availability, read-back, booking, shared state, call notes |
| `npm run test:verbosity` | Measures words and seconds per voice reply across three businesses |
| `npm run test:security` | Voice origin check, malformed start, idle sockets, oversized bodies |
| `node scripts/voice-safety-test.mjs` | Gas leak and airway emergencies: correct 911 instruction plus staff alert |
| `node scripts/voice-dates-test.mjs` | The agent resolves "Wednesday", "tomorrow" and so on without asking |

The live voice tests make several calls. Start the server with `VOICE_CALLS_PER_HOUR=500` when running them back to back, or the per-IP demo limit (15 an hour) will block them.

The `test:*` scripts target `http://localhost:3000`. To test a deployment, run them directly, for example `node scripts/api-test.mjs https://your-domain`.

## Configuration

All settings are in [.env.example](.env.example). The essentials:

| Variable | Required | Purpose |
| --- | --- | --- |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | yes | Bedrock access (`us-east-1` recommended) |
| `NOVA_SONIC_MODEL_ID` | no | Voice model, default `amazon.nova-2-sonic-v1:0` |
| `BEDROCK_CHAT_MODEL_ID` | no | Chat model, default Claude Haiku 4.5 (global inference profile) |
| `VOICE_MAX_CALL_SECONDS`, `VOICE_MAX_SESSIONS`, `VOICE_CALLS_PER_HOUR` | no | Public demo cost guards (300 s, 8, 15) |
| `VOICE_ENDPOINTING` | no | Pause before the agent replies: `HIGH` 1.5 s, `MEDIUM` 1.75 s (default), `LOW` 2.0 s for callers who pause a lot |
| `RATE_LIMIT_PER_MINUTE` | no | Chat requests per IP per minute (20) |
| `ALLOWED_ORIGINS` | no | Extra origins allowed to open voice calls |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_BOOKING_URL` | no | "Book a call" button target |

## Project structure

```
server.ts                         Custom server: Next.js + /api/voice WebSocket, origin check
src/server/voice-session.ts       Nova 2 Sonic bridge: audio, tools, captions, barge-in, limits, call notes
src/lib/frontdesk/
  businesses.ts                   The 3 demo businesses: services, prices, hours, knowledge, safety rules
  tools.ts                        The 8 agent tools (shared by voice + chat), with validation
  prompt.ts                       System prompt builder (voice vs chat style, calendar grounding)
  store.ts / seed.ts              Per-visitor sandboxes, realistic seeded calendar and 14-day history
  summary.ts                      AI call notes (summary, sentiment, follow-up, unanswered questions)
  time.ts                         Business-time-zone date math
src/app/api/{chat,sandbox,dashboard,health}/route.ts
src/components/demo/              Voice panel, chat panel, live calendar, business panel
src/components/dashboard/         KPIs, charts, conversation log, transcript drawer
src/components/landing/           Animated call preview, ROI calculator
public/worklets/                  Mic capture (16 kHz PCM) and speaker playback AudioWorklets
src/lib/client/barge-in-gate.ts   Lets the caller interrupt while filtering speaker echo
scripts/                          Tests and the Nova Sonic account check
```

## Deploying

The voice server needs a **long-running Node process with WebSockets and HTTPS**, so serverless hosts (Vercel, Netlify) are not suitable. Render is the simplest option. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Known limitations (by design, for a demo)

- **State is in memory.** Sandboxes reset on restart and the app must run as a **single instance**.
- **SMS, staff transfers and the phone line are simulated.** The demo uses the browser microphone instead of a phone number.
- **The dashboard history is simulated** (14 days, deterministic per business and day). Your own conversations are added to it live.
- **Echo:** with laptop speakers, a barge-in gate filters speaker echo while still letting a real voice interrupt, but headphones still give the best call.

To turn this into a production system for a real client, see [docs/customizing-for-a-client.md](docs/customizing-for-a-client.md).

## More docs

- [docs/demo-guide.md](docs/demo-guide.md): how to present it to a client in 5 minutes
- [docs/architecture.md](docs/architecture.md): technical deep dive
- [docs/customizing-for-a-client.md](docs/customizing-for-a-client.md): from demo to production
- [DEPLOYMENT.md](DEPLOYMENT.md): hosting, HTTPS, environment, checklist

---

Designed and built by **Azaz Ali**. The businesses, people and phone numbers in the demo are fictional.
