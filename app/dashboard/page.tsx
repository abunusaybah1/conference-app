import type { Metadata } from "next";
import DashboardShell from "./DashboardShell";

export const metadata: Metadata = { title: "Recordings" };

export default function DashboardPage() {
  return <DashboardShell />;
}
