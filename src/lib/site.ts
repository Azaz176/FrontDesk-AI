export const site = {
  name: "FrontDesk AI",
  author: "Azaz Ali",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "azaz@nexus.com",
  bookingUrl: process.env.NEXT_PUBLIC_BOOKING_URL,
  portfolioUrl: process.env.NEXT_PUBLIC_PORTFOLIO_URL,
  linkedinUrl: process.env.NEXT_PUBLIC_LINKEDIN_URL,
  githubUrl: process.env.NEXT_PUBLIC_GITHUB_URL,
};

/** "Book a call" falls back to a pre-filled email when no scheduling link is configured. */
export function contactHref(subject = "AI receptionist for my business") {
  if (site.bookingUrl && /^https?:\/\//.test(site.bookingUrl)) return site.bookingUrl;
  const body = "Hi Azaz,\n\nI saw the FrontDesk AI demo. My business is:\nWe get about ___ calls a week.\n\nCan we talk?";
  return `mailto:${site.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
