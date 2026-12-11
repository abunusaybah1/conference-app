import type { Metadata } from "next";
import StudentDashboard from "@/components/StudentDashboard";

export const metadata: Metadata = { title: "My classes" };

export default function StudentPage() {
  return <StudentDashboard />;
}
