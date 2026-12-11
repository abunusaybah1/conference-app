import type { Metadata } from "next";
import ClassesManager from "@/components/ClassesManager";
import TeacherOnly from "@/components/TeacherOnly";

export const metadata: Metadata = { title: "Classes" };

export default function ClassesPage() {
  return (
    <TeacherOnly>
      <ClassesManager />
    </TeacherOnly>
  );
}
