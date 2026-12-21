import Link from "next/link";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--brand)" />
      <path
        d="M22.5 17c1.2 0 2.3.7 2.8 1.9l2.4 5.6c.5 1.2.2 2.6-.8 3.5l-2.6 2.3a24 24 0 0 0 9.4 9.4l2.3-2.6c.9-1 2.3-1.3 3.5-.8l5.6 2.4c1.2.5 1.9 1.6 1.9 2.8v4.4c0 1.7-1.3 3.1-3 3.1C29.7 50.4 13.6 34.3 14.6 20c.1-1.7 1.5-3 3.1-3h4.8z"
        fill="#fff"
      />
      <path d="M44 13l1.6 4.1L49.7 19l-4.1 1.6L44 24.7l-1.6-4.1-4.1-1.6 4.1-1.9L44 13z" fill="#fcd34d" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-ink" aria-label="FrontDesk AI home">
      <LogoMark />
      <span className="text-[17px]">
        FrontDesk<span className="text-brand"> AI</span>
      </span>
    </Link>
  );
}
