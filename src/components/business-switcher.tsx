"use client";

import { usePathname, useRouter } from "next/navigation";
import { BUSINESSES, BUSINESS_IDS } from "@/lib/frontdesk/businesses";
import type { BusinessId } from "@/lib/frontdesk/types";
import { cx } from "@/lib/format";

export function BusinessSwitcher({ value }: { value: BusinessId }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <div role="radiogroup" aria-label="Demo business" className="inline-flex rounded-full border border-line bg-surface p-1 shadow-sm">
      {BUSINESS_IDS.map((id) => {
        const b = BUSINESSES[id];
        const active = id === value;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={active}
            onClick={() => router.replace(`${pathname}?business=${id}`, { scroll: false })}
            className={cx(
              "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition sm:px-4",
              active ? "text-white shadow" : "text-muted hover:text-ink",
            )}
            style={active ? { background: b.brand.color } : undefined}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: active ? "#fff" : b.brand.color }} aria-hidden />
            <span className="hidden sm:inline">{b.shortIndustry}</span>
            <span className="sm:hidden">{b.shortIndustry.split(" ")[0]}</span>
          </button>
        );
      })}
    </div>
  );
}
