import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardApp } from "@/components/dashboard/dashboard-app";

export const metadata: Metadata = {
  title: "Owner dashboard",
  description: "See every conversation the AI receptionist handled, what it booked, and the revenue it recovered.",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <DashboardApp />
    </Suspense>
  );
}
