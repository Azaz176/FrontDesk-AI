"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChartNoAxesColumn, MessageCircle, Moon, PhoneCall, Sun } from "lucide-react";
import { getBusiness } from "@/lib/frontdesk/businesses";
import type { SandboxView } from "@/lib/frontdesk/view-types";
import { useSandboxId } from "@/lib/client/use-sandbox";
import { usePolledJson } from "@/lib/client/use-polled-json";
import { cx } from "@/lib/format";
import { Logo } from "@/components/site/logo";
import { BusinessSwitcher } from "@/components/business-switcher";
import { VoicePanel } from "./voice-panel";
import { ChatPanel } from "./chat-panel";
import { BusinessPanel } from "./business-panel";

export function DemoApp() {
  const params = useSearchParams();
  const business = getBusiness(params.get("business"));
  const sandboxId = useSandboxId();
  const [mode, setMode] = useState<"call" | "chat">("call");
  const [now, setNow] = useState(0);
  const [resetting, setResetting] = useState(false);

  const url = sandboxId ? `/api/sandbox?businessId=${business.id}&sandboxId=${sandboxId}` : null;
  const { data: view, refresh, setData } = usePolledJson<SandboxView>(url, 5000);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, []);

  const onActivity = useCallback(() => {
    void refresh().then(() => setNow(Date.now()));
  }, [refresh]);

  const reset = async () => {
    if (!url) return;
    setResetting(true);
    try {
      const res = await fetch(url, { method: "DELETE" });
      if (res.ok) setData(await res.json());
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-dvh" style={{ ["--biz" as string]: business.brand.color }}>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="hidden sm:block">
            <Logo />
          </div>
          <BusinessSwitcher value={business.id} />
          <Link
            href={`/dashboard?business=${business.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold transition hover:border-ink"
          >
            <ChartNoAxesColumn className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Owner dashboard</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold text-white" style={{ background: business.brand.color }} aria-hidden>
            {business.name[0]}
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{business.name}</h1>
            <p className="text-sm text-muted">
              {business.industry} · {business.city} · {business.phone}
            </p>
          </div>
          {view && (
            <span
              className={cx(
                "ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                view.openNow ? "bg-money-soft text-money" : "bg-brand-soft text-brand-ink",
              )}
            >
              {view.openNow ? <Sun className="h-3.5 w-3.5" aria-hidden /> : <Moon className="h-3.5 w-3.5" aria-hidden />}
              {view.localTime} local · {view.openNow ? "Open now" : "Closed, so the AI is covering after hours"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]">
          <section aria-label="Customer side" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-muted">You are the customer</p>
            <div className="card flex h-[640px] flex-col overflow-hidden">
              <div role="tablist" aria-label="Contact method" className="grid grid-cols-2 border-b border-line bg-surface-2/60 p-1">
                {(
                  [
                    { id: "call", label: "Phone call", icon: PhoneCall },
                    { id: "chat", label: "Website chat", icon: MessageCircle },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={mode === t.id}
                    onClick={() => setMode(t.id)}
                    className={cx(
                      "inline-flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition",
                      mode === t.id ? "bg-surface shadow-sm" : "text-muted hover:text-ink",
                    )}
                  >
                    <t.icon className="h-4 w-4" aria-hidden /> {t.label}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1">
                <div className={mode === "call" ? "h-full" : "hidden"}>
                  <VoicePanel key={`voice-${business.id}`} business={business} sandboxId={sandboxId} onActivity={onActivity} />
                </div>
                <div className={mode === "chat" ? "h-full" : "hidden"}>
                  <ChatPanel key={`chat-${business.id}`} business={business} sandboxId={sandboxId} onActivity={onActivity} />
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Business side" className="min-w-0">
            <BusinessPanel business={business} view={view} now={now} onReset={reset} resetting={resetting} />
          </section>
        </div>
      </main>
    </div>
  );
}
