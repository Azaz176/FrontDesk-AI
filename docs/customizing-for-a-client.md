# From demo to production: customizing for a client

The demo is built so that the parts that change for each client are isolated. This is a typical path from "demo" to "live on their phone line".

## 1. Business profile (day 1)

Edit or add an entry in `src/lib/frontdesk/businesses.ts`:

- `services`: names, durations, prices (`price` for revenue reporting, `priceLabel` for what the agent says).
- `hours`, `timeZone`, `address`, `phone`, `staff`.
- `knowledge`: FAQ entries with `keywords`. Start from the client's website, intake forms and the questions their staff answer most.
- `safetyRules`: industry-specific escalation rules. **Review these with the client.**
- `greeting`, `receptionistName`, `voiceId` (Nova 2 Sonic voices, e.g. `tiffany`, `matthew`), `brand` colours.

Run `npm run test:knowledge` and add the client's real questions as test cases.

## 2. Real calendar (week 1)

Replace the sandbox calendar in `tools.ts` (`freeSlots`, `book_appointment`, `find_appointment`, `reschedule_appointment`, `cancel_appointment`) with the client's system. Typical options:

- Google Calendar or Microsoft 365 (free/busy plus event creation)
- Calendly or Cal.com APIs
- Industry systems (dental practice management, salon booking, field-service tools for HVAC)

Keep the same tool names and return shapes, so the prompts, UI cards and tests keep working.

## 3. Notifications (week 1)

- **SMS:** send via Twilio or Amazon SNS from `sendSms()` in `tools.ts`. Use templates approved by the client and include opt-out text.
- **Staff alerts:** route `transfer_to_human` and `take_message` tickets to email, Slack or Teams, or the client's CRM.

## 4. Phone line (week 2)

The voice session already speaks the Nova 2 Sonic protocol, so only the audio transport changes:

- **Amazon Connect** or a **SIP gateway** to Nova 2 Sonic (AWS publishes samples for both), or
- **Twilio Media Streams**: bridge the call's audio WebSocket to `VoiceSession` (convert between 8 kHz μ-law and 16/24 kHz PCM).

Live transfer to a person becomes a real call transfer instead of a simulated ticket.

## 5. Persistence and multi-tenancy

- Move `store.ts` to **Postgres** (or DynamoDB) for conversations, tickets and gaps; keep transient voice state in memory.
- Once state is external, the app can run on multiple instances.
- Add **authentication** to `/dashboard` (it's public in the demo).
- Decide **transcript retention** with the client, and document it in their privacy policy.

## 6. Compliance notes (discuss with the client)

- **Call recording and AI disclosure:** some US states require all-party consent. Add a short disclosure to the greeting ("This call may be recorded…").
- **Healthcare:** for clinics, avoid collecting medical details beyond what's needed for scheduling, and check HIPAA obligations (BAA with AWS, data handling) before going live.
- **SMS:** follow TCPA and carrier rules (consent, opt-out, quiet hours).

## 7. Quality loop (ongoing)

- Review the dashboard weekly: **"Questions the AI couldn't answer"** become new knowledge entries.
- Add any problematic conversation as a regression case (`scripts/knowledge-test.ts`, `scripts/api-test.mjs`).
- Track resolution rate, escalations and booking rate month over month. That's the value report for a care plan.
