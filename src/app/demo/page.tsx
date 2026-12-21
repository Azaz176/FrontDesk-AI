import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoApp } from "@/components/demo/demo-app";

export const metadata: Metadata = {
  title: "Live demo: call the AI receptionist",
  description: "Call or chat with an AI receptionist for a dental clinic, HVAC company or hair salon, and watch it book real appointments.",
};

export default function DemoPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <DemoApp />
    </Suspense>
  );
}
