import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  BookOpenCheck,
  CalendarClock,
  ChartNoAxesColumn,
  Headphones,
  MessageSquareText,
  Moon,
  PhoneCall,
  ShieldCheck,
  Siren,
  Sparkles,
} from "lucide-react";
import { BUSINESSES, BUSINESS_IDS } from "@/lib/frontdesk/businesses";
import { contactHref, site } from "@/lib/site";
import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { LiveCallPreview } from "@/components/landing/live-call-preview";
import { RoiCalculator } from "@/components/landing/roi-calculator";
import { instrument } from "./fonts";

const SOURCE_URL = "https://www.futurocorp.com/blogs/missed-call-economics";

function SectionHeading({ eyebrow, title, intro }: { eyebrow: string; title: React.ReactNode; intro?: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-brand">{eyebrow}</p>
      <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {intro && <p className="mt-4 text-lg text-muted text-pretty">{intro}</p>}
    </div>
  );
}

const steps = [
  { icon: PhoneCall, title: "A customer calls or chats", body: "Day or night, the AI picks up in about two seconds. No hold music, no voicemail." },
  { icon: CalendarClock, title: "It handles the request", body: "Answers from your business info, checks your real calendar, and books, reschedules or cancels." },
  { icon: BellRing, title: "You get the results", body: "The customer gets a text confirmation. You get notes, follow-ups and a dashboard of what it earned." },
];

const features = [
  { icon: Moon, title: "Works 24/7", body: "Nights, weekends and lunch rushes, when roughly a third of calls come in." },
  { icon: Headphones, title: "Natural voice and chat", body: "Real-time speech on the phone, plus the same agent as a chat on your website." },
  { icon: CalendarClock, title: "Books into your calendar", body: "Checks live availability and confirms by text. Handles reschedules and cancellations too." },
  { icon: BookOpenCheck, title: "Answers from your info only", body: "Prices, insurance, policies. If it doesn't know, it says so and takes a message. No guessing." },
  { icon: Siren, title: "Spots emergencies", body: "Recognises urgent situations, gives safety guidance and hands off to your team immediately." },
  { icon: ChartNoAxesColumn, title: "Shows you the money", body: "Every conversation is summarised, with bookings, revenue and after-hours demand on one dashboard." },
];

export default function Home() {
  return (
    <div className={instrument.variable}>
      <Navbar />
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" aria-hidden />
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden />
                AI receptionist for clinics, salons and home services
              </p>
              <h1 className="text-[2.6rem] font-bold leading-[1.05] tracking-tight text-balance sm:text-6xl">
                Never miss <span className="font-serif text-[1.08em] font-normal italic text-brand">another customer.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted text-pretty">
                FrontDesk AI answers every call and website chat, 24/7. It books appointments into your calendar, answers questions about
                your business, and passes urgent issues to your team, so missed calls stop costing you customers.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/demo"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-brand/25 transition hover:bg-brand-ink"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden /> Talk to the AI receptionist
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-6 py-3.5 text-[15px] font-semibold transition hover:border-ink"
                >
                  See the owner dashboard <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <p className="mt-4 text-sm text-muted">Live demo in your browser. Uses your microphone; no sign-up.</p>
            </div>
            <LiveCallPreview />
          </div>
        </section>

        {/* Problem stats */}
        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-3">
            {[
              { stat: "25–60%", label: "of calls to small service businesses go unanswered" },
              { stat: "~8 in 10", label: "callers who reach voicemail hang up instead of leaving a message" },
              { stat: "~2 sec", label: "for FrontDesk AI to answer, every call, any hour (measured in this demo)" },
            ].map((s) => (
              <div key={s.stat} className="text-center sm:text-left">
                <p className="text-4xl font-bold tracking-tight tabular">{s.stat}</p>
                <p className="mt-1 text-sm text-muted">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="mx-auto max-w-6xl px-5 pb-6 text-[11px] text-muted">
            Industry estimates compiled from small-business call studies.{" "}
            <a href={SOURCE_URL} className="underline underline-offset-2 hover:text-ink" target="_blank" rel="noopener noreferrer">
              Source
            </a>
          </p>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
          <SectionHeading
            eyebrow="How it works"
            title="Like your best receptionist, without the hold music"
            intro="It doesn't replace your team. It catches every call they can't get to and does the routine work for them."
          />
          <ol className="grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="card relative p-6">
                <span className="absolute right-5 top-5 font-serif text-4xl italic text-line-strong" aria-hidden>
                  {i + 1}
                </span>
                <s.icon className="h-6 w-6 text-brand" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Industries */}
        <section className="bg-surface-2/60 py-24">
          <div className="mx-auto max-w-6xl px-5">
            <SectionHeading
              eyebrow="Try it as a real business"
              title="Pick a business and give it a call"
              intro="Each demo has its own services, prices, policies, team and a live calendar. Ask anything a real customer would."
            />
            <div className="grid gap-5 md:grid-cols-3">
              {BUSINESS_IDS.map((id) => {
                const b = BUSINESSES[id];
                return (
                  <Link
                    key={id}
                    href={`/demo?business=${id}`}
                    className="card group flex flex-col p-6 transition hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    <span
                      className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold text-white"
                      style={{ background: b.brand.color }}
                      aria-hidden
                    >
                      {b.name[0]}
                    </span>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{b.shortIndustry} · {b.city}</p>
                    <h3 className="mt-1 text-xl font-semibold">{b.name}</h3>
                    <p className="mt-2 flex-1 text-[15px] text-muted">&ldquo;{b.suggestedPrompts[0].text}&rdquo;</p>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: b.brand.color }}>
                      Call {b.receptionistName} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ROI */}
        <section id="roi" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
          <SectionHeading
            eyebrow="ROI calculator"
            title={
              <>
                What are missed calls <span className="font-serif font-normal italic text-brand">costing you?</span>
              </>
            }
            intro="Move the sliders to match your business. Most owners are surprised by the number."
          />
          <RoiCalculator />
        </section>

        {/* Features */}
        <section className="border-t border-line bg-surface py-24">
          <div className="mx-auto max-w-6xl px-5">
            <SectionHeading eyebrow="What it does" title="Everything a great front desk does, plus the reporting" />
            <div className="grid gap-px overflow-hidden rounded-[var(--radius)] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <div key={f.title} className="bg-surface p-6">
                  <f.icon className="h-5 w-5 text-brand" aria-hidden />
                  <h3 className="mt-3 font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{f.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 flex flex-col items-start gap-4 rounded-[var(--radius)] border border-line bg-surface-2/60 p-6 sm:flex-row sm:items-center">
              <ShieldCheck className="h-8 w-8 shrink-0 text-money" aria-hidden />
              <div className="text-[15px] text-muted">
                <span className="font-semibold text-ink">Built on enterprise AI.</span> Real-time speech by Amazon Nova 2 Sonic and chat by
                Anthropic Claude, both running on AWS Bedrock. It never asks for card numbers or medical records, follows your
                escalation rules and keeps a full transcript of every conversation.
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 py-24">
          <div className="relative overflow-hidden rounded-[28px] bg-ink px-6 py-14 text-center text-white sm:px-12">
            <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-brand/50 blur-3xl" aria-hidden />
            <div className="absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl" aria-hidden />
            <div className="relative mx-auto max-w-2xl">
              <MessageSquareText className="mx-auto h-8 w-8 text-amber-300" aria-hidden />
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Want an AI receptionist <span className="font-serif font-normal italic">for your business?</span>
              </h2>
              <p className="mt-4 text-lg text-white/75">
                I set it up with your services, prices, calendar and phone number, usually in about two weeks. Let&apos;s look at your
                call volume and see if it&apos;s worth it.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <a href={contactHref()} className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3.5 font-semibold text-ink transition hover:bg-brand-soft">
                  Book a free 20-minute call
                </a>
                <Link href="/demo" className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3.5 font-semibold transition hover:bg-white/10">
                  Try the demo first
                </Link>
              </div>
              <p className="mt-5 text-sm text-white/60">or email {site.contactEmail}</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
