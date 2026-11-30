"use client";

import dynamic from "next/dynamic";

// Browser-only, so the saved passcode can be read straight away.
const Dashboard = dynamic(() => import("@/components/Dashboard"), {
  ssr: false,
  loading: () => (
    <main className="flex min-h-dvh items-center justify-center">
      <p className="text-neutral-400">Loading…</p>
    </main>
  ),
});

export default function DashboardShell() {
  return <Dashboard />;
}
