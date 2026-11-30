import Link from "next/link";
import { Logo } from "./logo";

const links = [
  { href: "/#how", label: "How it works" },
  { href: "/#roi", label: "ROI calculator" },
  { href: "/demo", label: "Live demo" },
  { href: "/dashboard", label: "Owner dashboard" },
] as const;

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5" aria-label="Main">
        <Logo />
        <ul className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="transition-colors hover:text-ink">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/demo"
          className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-ink"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          Try the live demo
        </Link>
      </nav>
    </header>
  );
}
