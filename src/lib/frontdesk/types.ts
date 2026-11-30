export type BusinessId = "dental" | "hvac" | "salon";
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Service {
  id: string;
  name: string;
  durationMin: number;
  /** Price in USD used for booking value; `priceLabel` is what the agent says. */
  price: number;
  priceLabel: string;
  description: string;
}

export interface KnowledgeEntry {
  topic: string;
  keywords: string[];
  answer: string;
}

export interface Business {
  id: BusinessId;
  name: string;
  industry: string;
  shortIndustry: string;
  tagline: string;
  city: string;
  address: string;
  phone: string;
  timeZone: string;
  /** [openHour, closeHour] in 24h local time; missing day = closed. */
  hours: Partial<Record<Weekday, [number, number]>>;
  services: Service[];
  staff: { name: string; role: string }[];
  knowledge: KnowledgeEntry[];
  /** Industry-specific escalation rules injected into the system prompt. */
  safetyRules: string[];
  /** Deterministic safety net: caller phrases (regex sources, case-insensitive) that alert staff even if the model doesn't, with the exact safety sentence the caller must hear. */
  emergencyPatterns: { pattern: string; say: string }[];
  bookingStyle: string;
  brand: { color: string; soft: string; ink: string };
  voiceId: string;
  receptionistName: string;
  greeting: string;
  /** Seed volume for the simulated history shown on the dashboard. */
  dailyVolume: number;
  suggestedPrompts: { label: string; text: string }[];
}

export interface Appointment {
  id: string;
  code: string;
  serviceId: string;
  date: string; // YYYY-MM-DD (business local)
  start: string; // HH:MM 24h
  durationMin: number;
  customerName: string;
  phone: string;
  notes?: string;
  source: "existing" | "ai";
  status: "booked" | "cancelled";
  createdAt: number;
}

export type Channel = "voice" | "chat";
export type Outcome = "booked" | "rescheduled" | "cancelled" | "answered" | "message" | "escalated" | "abandoned";

export interface TranscriptTurn {
  role: "caller" | "agent" | "tool";
  text: string;
  at: number;
}

export interface ActionRecord {
  tool: string;
  input: Record<string, unknown>;
  output: unknown;
  ok: boolean;
  at: number;
}

export interface Conversation {
  id: string;
  channel: Channel;
  startedAt: number;
  endedAt?: number;
  afterHours: boolean;
  callerName?: string;
  transcript: TranscriptTurn[];
  actions: ActionRecord[];
  outcome?: Outcome;
  summary?: string;
  sentiment?: "positive" | "neutral" | "negative";
  followUp?: string;
  valueUsd: number;
  live: boolean;
  /** Voice only: booking awaiting the caller's "yes" after the read-back. */
  pendingBooking?: { key: string; callerTurns: number };
  /** Set by the safety net: the exact instruction the caller must hear. */
  safetyMessage?: string;
}

export interface OutboundMessage {
  id: string;
  kind: "sms";
  to: string;
  body: string;
  at: number;
}

export interface MessageTicket {
  id: string;
  kind: "callback" | "quote" | "transfer";
  urgency: "emergency" | "high" | "normal";
  name?: string;
  phone?: string;
  summary: string;
  at: number;
  conversationId?: string;
}

export interface KnowledgeGap {
  question: string;
  at: number;
}

export interface Sandbox {
  key: string;
  businessId: BusinessId;
  createdAt: number;
  touchedAt: number;
  appointments: Appointment[];
  conversations: Conversation[];
  messages: OutboundMessage[];
  tickets: MessageTicket[];
  gaps: KnowledgeGap[];
}
