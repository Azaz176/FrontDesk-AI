/** Client-side shapes of the /api/sandbox and /api/dashboard responses. */

export interface CalendarAppointment {
  id: string;
  start: number;
  durationMin: number;
  timeLabel: string;
  service: string;
  customer: string;
  source: "existing" | "ai";
  createdAt: number;
  code?: string;
}

export interface CalendarDay {
  date: string;
  label: string;
  shortLabel: string;
  open: number;
  close: number;
  appointments: CalendarAppointment[];
}

export interface SandboxView {
  business: { id: string; name: string; city: string };
  localTime: string;
  openNow: boolean;
  days: CalendarDay[];
  messages: { id: string; to: string; body: string; at: number }[];
  tickets: { id: string; kind: "callback" | "quote" | "transfer"; urgency: "emergency" | "high" | "normal"; name?: string; phone?: string; summary: string; at: number }[];
  aiBookings: number;
}

export interface DashboardConversation {
  id: string;
  channel: "voice" | "chat";
  startedAt: number;
  durationSec: number;
  afterHours: boolean;
  callerName?: string;
  outcome?: string;
  summary?: string;
  sentiment?: string;
  followUp?: string;
  valueUsd: number;
  live: boolean;
  yours: boolean;
  transcript: { role: "caller" | "agent" | "tool"; text: string; at: number }[];
  actions: { tool: string; ok: boolean; at: number }[];
}

export interface DashboardData {
  business: { id: string; name: string; shortIndustry: string };
  kpis: {
    conversations: number;
    voiceShare: number;
    bookings: number;
    bookingRate: number;
    revenue: number;
    afterHours: number;
    afterHoursShare: number;
    afterHoursRevenue: number;
    resolvedRate: number;
    escalations: number;
    hoursSaved: number;
    avgHandleSec: number;
    yourConversations: number;
  };
  assumptions: { staffMinPerContact: number; adminMinPerBooking: number };
  series: { date: string; label: string; conversations: number; bookings: number; revenue: number; afterHours: number }[];
  outcomes: Record<string, number>;
  byHour: number[];
  recent: DashboardConversation[];
  followUps: { text: string; urgency: string; at: number; yours: boolean }[];
  gaps: { question: string; yours: boolean }[];
}
