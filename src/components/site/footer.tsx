import Link from "next/link";
import { contactHref, site } from "@/lib/site";
import { Logo } from "./logo";

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-sm text-sm text-muted">
            A working demo of an AI receptionist, designed and built by {site.author}. The businesses shown are fictional.
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-muted">
          <li><Link className="hover:text-ink" href="/demo">Live demo</Link></li>
          <li><Link className="hover:text-ink" href="/dashboard">Owner dashboard</Link></li>
          {site.portfolioUrl && <li><a className="hover:text-ink" href={site.portfolioUrl}>More projects</a></li>}
          {site.linkedinUrl && <li><a className="hover:text-ink" href={site.linkedinUrl}>LinkedIn</a></li>}
          {site.githubUrl && <li><a className="hover:text-ink" href={site.githubUrl}>GitHub</a></li>}
          <li><a className="hover:text-ink" href={contactHref()}>Contact</a></li>
        </ul>
      </div>
    </footer>
  );
}
