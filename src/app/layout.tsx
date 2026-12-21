import type { Metadata, Viewport } from "next";
import { jakarta } from "./fonts";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "FrontDesk AI: the AI receptionist that never misses a customer",
    template: "%s · FrontDesk AI",
  },
  description:
    "An AI receptionist for service businesses. Answers every call and chat 24/7, books appointments into your calendar, answers questions and hands urgent issues to your team.",
  openGraph: {
    title: "FrontDesk AI: never miss another customer",
    description: "Talk to a live AI receptionist that books real appointments. Voice and chat, 24/7.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#fbfaf7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} antialiased`}>
      <body className="min-h-dvh bg-bg text-ink">{children}</body>
    </html>
  );
}
