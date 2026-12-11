import type { Metadata } from "next";
import DashboardShell from "./DashboardShell";
import TeacherOnly from "@/components/TeacherOnly";

export const metadata: Metadata = { title: "Recordings" };

export default function DashboardPage() {
  return (
    <TeacherOnly>
      <DashboardShell />
    </TeacherOnly>
  );
}
