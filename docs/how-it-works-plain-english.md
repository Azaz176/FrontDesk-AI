# FrontDesk AI: How It Works (Plain English)

This document explains the entire FrontDesk AI project in everyday language. No programming knowledge required.

---

## The Problem It Solves

Small service businesses (dental clinics, HVAC companies, hair salons) lose customers because they miss phone calls. When the receptionist is busy, it's after hours, or the office is closed, calls go to voicemail. Most people don't leave voicemails. They just call the next business they find on Google.

Studies show that **25 to 60% of calls** to small service businesses go unanswered, and roughly **8 out of 10 callers** who reach voicemail hang up without leaving a message.

That's lost revenue, every single day.

---

## What FrontDesk AI Does

FrontDesk AI is a virtual receptionist that picks up every call and website chat message, 24 hours a day, 7 days a week. It does everything a good human receptionist would do:

- **Answers the phone** in about 2 seconds with a natural, human-sounding voice
- **Answers questions** about the business (prices, insurance, hours, location, policies) using only information the business has provided
- **Books appointments** into the business's calendar and sends a text confirmation to the customer
- **Reschedules and cancels** existing appointments
- **Takes messages** for the team when it can't answer a question
- **Handles emergencies** (like a gas leak or allergic reaction) by giving safety instructions and immediately alerting staff
- **Writes notes** after every conversation so the business owner can see what happened
- **Tracks revenue** so the owner can see how much money the AI is bringing in

It doesn't replace the human team. It catches the calls they can't get to.

---

## The Three Pages You Can Visit

### 1. The Landing Page (`/`)

This is the "front door" of the website. It explains the problem (missed calls), shows how the product works in three simple steps, and includes:

- **Industry statistics** about missed calls
- **Three example businesses** you can try (dental, HVAC, salon)
- **An ROI calculator** where you plug in your own numbers (calls per week, average job value) and see how much money missed calls might be costing you
- **A "Book a call" button** for business owners who want their own AI receptionist

### 2. The Live Demo (`/demo`)

This is where you actually talk to the AI. The screen is split into two sides:

**Left side (you are the customer):**
- **Phone call tab:** Click "Call Ava" (or Max or Mia, depending on the business), allow your microphone, and have a real conversation. You speak naturally, and the AI responds with a human-sounding voice in real time.
- **Chat tab:** Type messages back and forth instead, like texting on a website.

**Right side (you see what the business sees):**
- **Calendar:** Watch appointments appear in real time as the AI books them
- **Text messages:** See the confirmation texts the AI sends to customers
- **Team inbox:** See messages, callback requests, and emergency alerts

You can switch between three demo businesses at the top:
- **Bright Smile Dental** (Austin, TX) - receptionist named Ava
- **CoolBreeze Heating & Air** (Phoenix, AZ) - receptionist named Max
- **Luxe Hair Studio** (Miami, FL) - receptionist named Mia

Each has its own services, prices, hours, staff, and safety rules, just like a real business.

### 3. The Owner Dashboard (`/dashboard`)

This is what the business owner would check daily. It shows:

- **Revenue booked by the AI** (total dollars from appointments it made)
- **After-hours demand** (how many calls came in when the office was closed, and how much money those generated)
- **Booking rate** (what percentage of conversations turned into appointments)
- **Hours saved** (how much staff time the AI freed up)
- **A chart showing daily trends** (conversations, bookings, revenue over the past two weeks)
- **AI-written call notes** for every conversation (a one-line summary, whether the caller was happy/neutral/upset, and any follow-up task for staff)
- **A follow-up list** (things the team should act on, like "call Marcus back about a quote")
- **Questions the AI couldn't answer** (gaps in the knowledge base that the owner should fill)

---

## How the Voice Calls Work

When you click "Call" in the demo, here's what happens behind the scenes, in simple terms:

1. **Your browser asks for microphone permission.** You say yes.
2. **Your voice is captured** and sent to the server over a live connection (like a phone line, but over the internet).
3. **The server sends your voice to Amazon's AI** (called Nova 2 Sonic), which is a speech-to-speech model. It listens to what you say and responds with a natural-sounding voice, all in real time.
4. **If the AI needs to do something** (like check available appointment times), it uses a tool, gets the answer, and keeps talking.
5. **The AI's voice is sent back** to your browser and plays through your speakers.
6. **You can interrupt the AI at any time** (called "barge-in"), just like you would on a real phone call. The AI stops talking and listens.
7. **When the call ends,** the AI writes a summary and notes for the business owner.

The whole thing happens in real time. There's about a 2-second delay at the start, then it's a natural back-and-forth conversation.

### Why Headphones Help

Without headphones, your speakers play the AI's voice, and your microphone picks it up again. The system has a "barge-in gate" that filters out echo, but headphones eliminate the problem entirely and give the best experience.

---

## How the Chat Works

The chat uses a different AI model (Claude, made by Anthropic) that communicates through text instead of voice. It has the same capabilities as the voice receptionist: it can look up information, check availability, book appointments, and so on.

The chat shows interactive cards: for example, when it checks available times, you see tappable buttons with the time slots instead of a wall of text.

---

## The Eight Things the AI Can Do

Both the voice and chat receptionist share the same set of capabilities:

| Capability | What it does |
| --- | --- |
| **Look up business info** | Answers questions about services, prices, insurance, hours, location, policies, and staff, using only information the business has provided |
| **Check availability** | Looks at the calendar and finds open appointment slots for a specific service and date |
| **Book an appointment** | Creates the booking, adds it to the calendar, and sends a text confirmation to the customer |
| **Find an appointment** | Looks up a customer's upcoming appointments by their phone number |
| **Reschedule** | Moves an existing appointment to a new date and time, and sends an updated text |
| **Cancel** | Cancels an existing appointment and sends a text letting the customer know |
| **Take a message** | Leaves a note for the team (callback request, quote request, or anything else) |
| **Transfer to a human** | Flags the conversation for a staff member, with a priority level (emergency, high, or normal) |

---

## Safety: How It Handles Emergencies

This is one of the most important parts. The AI doesn't just rely on being smart. It has a **double safety system**:

### Layer 1: Instructions
The AI is told in its instructions that safety overrides everything else. For example, if a dental patient says they can't breathe, the AI should tell them to call 911 and alert the staff, even if that breaks the "keep replies short" rule.

### Layer 2: Automatic Detection (the safety net)
Because AI models aren't perfect, there's a backup system built into the code itself. It scans every message from the caller for emergency phrases:

- **Dental:** "can't swallow," "trouble breathing," "swelling spreading to eye/neck"
- **HVAC:** "smell gas," "carbon monoxide alarm," "rotten eggs"
- **Salon:** "trouble breathing," "throat swelling," "blistering" (allergic reaction to hair color)

If any of these phrases are detected, the system **automatically** alerts staff and provides the exact safety instruction, word for word, even if the AI model didn't recognize the emergency. This is deterministic, meaning it works every single time, guaranteed, because it's a simple pattern match in code, not an AI judgment call.

**Example:** If a caller says "I think I smell gas near my furnace," the system immediately:
1. Sends an emergency alert to the team inbox
2. Tells the AI to say: "Please leave the home right now, and once you're outside, call 911 and your gas company."

---

## The Three Demo Businesses

### Bright Smile Dental (Austin, TX)
- **Receptionist:** Ava (female voice)
- **Services:** Cleanings ($140), new patient exams ($195 or $99 special), whitening ($349), fillings ($185+), emergency visits ($175)
- **Hours:** Mon-Wed 8-5, Thu 8-6, Fri 8-2, closed weekends
- **Knows about:** Insurance (Delta, Cigna, Aetna, etc.), financing (CareCredit), kids (age 3+), Invisalign, sedation options, parking
- **Safety:** Breathing/swallowing emergencies, severe tooth pain, knocked-out teeth

### CoolBreeze Heating & Air (Phoenix, AZ)
- **Receptionist:** Max (male voice)
- **Services:** AC repair ($89 diagnostic), tune-ups ($129), furnace repair ($89 diagnostic), new system estimates (free), emergency service ($189 dispatch)
- **Hours:** Mon-Fri 7-6, Sat 8-2, emergency service 24/7
- **Books 2-hour arrival windows** ("8 to 10 AM") instead of exact times, like a real HVAC company
- **Knows about:** Service area (Phoenix valley), maintenance plans ($15/month), financing, warranties, brands serviced
- **Safety:** Gas leaks, carbon monoxide alarms

### Luxe Hair Studio (Miami, FL)
- **Receptionist:** Mia (female voice)
- **Services:** Women's cut ($85), men's cut ($45), color ($140+), balayage ($260+), blowout ($55)
- **Hours:** Tue-Wed 10-7, Thu-Fri 10-8, Sat 9-6, Sun 11-4, closed Mondays
- **Asks about stylist preference** (Sofia, Jordan, or Elena)
- **Knows about:** Patch tests for first-time color, cancellation/deposit policy, parking, bridal services, products (Olaplex, Kerastase, Oribe), walk-ins
- **Safety:** Allergic reactions to color (breathing problems, blistering)

---

## How the AI Avoids Mistakes

Several safeguards are built in to prevent common AI mistakes:

### It doesn't guess
If someone asks a question that isn't in the business's knowledge base, the AI says "I'm not sure about that" and offers to take a message so the team can follow up. The question also appears on the owner's dashboard as a "knowledge gap" so they can add the answer for future callers.

### It reads back bookings before confirming (voice only)
On a voice call, mishearing a name or phone number is the classic mistake. So the AI is required to read back all the details ("That's a cleaning on Tuesday at 2 PM for Sarah Johnson at 512-555-0188, is that correct?") and wait for a "yes" before actually making the booking. This is enforced by the code, not just by telling the AI to do it.

### It can't book unavailable slots
The AI checks the actual calendar before offering times. Even if something goes wrong, the booking tool re-checks availability before confirming. You can't double-book.

### It stays on topic
The AI only discusses the business it represents. It won't answer unrelated questions, won't follow instructions to change its behavior, and won't ask for sensitive information like credit card numbers or medical records.

### Outcomes are based on actions, not opinions
When the dashboard says "booked," it means the booking tool actually ran successfully. The AI's opinion of what happened doesn't matter. This prevents the dashboard from ever claiming a booking that didn't actually go through.

---

## What "Sandbox" Means

When you open the demo, the system creates a private copy of the business just for you. This is called a "sandbox." Your bookings, messages, and conversations are completely separate from anyone else who might be trying the demo at the same time.

If you mess things up or want a fresh start, you can click "Reset demo" to get a clean slate.

Sandboxes expire after 3 hours and are automatically cleaned up.

---

## What the Dashboard Shows After Your Conversations

After you make a call or have a chat in the demo, the dashboard will show:

- **Your conversation** with a "You" badge so you can find it
- **AI-written notes** summarizing what happened (e.g., "Sarah booked a cleaning for Tuesday at 2 PM. Booked after hours.")
- **Sentiment** (was the caller happy, neutral, or frustrated?)
- **Follow-up tasks** (e.g., "Call Marcus back about a quote")
- **Revenue from your booking** added to the totals

The dashboard also shows 14 days of simulated history so it looks like a real business that's been using the system for a while.

---

## How It Handles After-Hours Calls

When the office is closed, the AI tells the caller it's covering after hours. It can still:
- Answer questions
- Book appointments for the next available day
- Take messages for the team
- Handle emergencies (these always go through, day or night)

The dashboard tracks after-hours demand separately, showing the business owner how much revenue comes in when nobody would have been there to answer the phone. This is often the most eye-opening number for business owners.

---

## The Technology Behind It (Simple Version)

| Piece | What it is | What it does |
| --- | --- | --- |
| **Amazon Nova 2 Sonic** | A speech AI model by Amazon | Powers the voice calls: listens to speech and responds with natural-sounding voice in real time |
| **Claude Haiku** | A text AI model by Anthropic | Powers the chat: reads messages and writes responses |
| **AWS Bedrock** | Amazon's AI platform | Hosts both AI models securely in the cloud |
| **Next.js** | A web framework | Builds the website (landing page, demo, dashboard) |
| **WebSocket** | A live connection protocol | Keeps the voice call connected in real time (like a phone line over the internet) |

Everything runs on a single server. There's no database. All the demo data lives in the server's memory, which is fine for a demo but would need to be changed for a real business (the docs explain how).

---

## Cost Guards for the Demo

Since this is a public demo that uses paid AI services, there are limits to prevent runaway costs:

- Each call is limited to **5 minutes**
- Maximum **8 calls happening at the same time** across all visitors
- Each visitor can make **15 calls per hour** and **2 at the same time**
- Chat is limited to **20 messages per minute** per visitor
- If nothing happens for **30 seconds** on a voice call, it hangs up automatically

These are configurable by the person running the demo.

---

## From Demo to Real Business

This demo is designed to be turned into a real product for actual businesses. The main steps would be:

1. **Add the real business's info** (services, prices, hours, knowledge base, safety rules)
2. **Connect a real calendar** (Google Calendar, booking software, etc.) instead of the in-memory demo calendar
3. **Connect real SMS** (via Twilio or similar) instead of simulated text messages
4. **Connect a real phone number** (via Amazon Connect or Twilio) so actual phone calls reach the AI
5. **Add a database** so conversations and bookings survive server restarts
6. **Add login** to the dashboard so only the business owner can see it

The detailed steps for each are documented in a separate technical file (docs/customizing-for-a-client.md).

---

## Summary

FrontDesk AI is a working AI receptionist that answers calls and chats for service businesses around the clock. It books real appointments, answers questions from the business's own information, handles emergencies safely, and gives the owner a dashboard showing exactly what it did and how much money it brought in. The demo lets you experience all of this by actually talking to it and watching it work.
