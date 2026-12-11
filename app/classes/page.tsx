import type { Metadata } from "next";
import ClassesManager from "@/components/ClassesManager";

export const metadata: Metadata = { title: "Classes" };

export default function ClassesPage() {
  return <ClassesManager />;
}
