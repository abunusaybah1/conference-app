import { NextRequest, NextResponse } from "next/server";
import { getTeacher } from "@/lib/teacher-auth";
import { findOrCreateCourse } from "@/lib/courses";
import { supabaseAdmin } from "@/lib/supabase";

const NOT_TEACHER = "Please sign in with a teacher account";

export async function GET(req: NextRequest) {
  const teacher = await getTeacher(req);
  if (!teacher) {
    return NextResponse.json({ error: NOT_TEACHER }, { status: 401 });
  }

  const db = supabaseAdmin();
  const { data: courses, error } = await db
    .from("courses")
    .select("id, name")
    .eq("owner_id", teacher.id)
    .order("name");
  if (error) {
    return NextResponse.json(
      { error: "Could not load classes" },
      { status: 500 },
    );
  }

  const ids = (courses ?? []).map((c) => c.id as string);
  const counts = new Map<string, number>();
  if (ids.length > 0) {
    const { data: rows } = await db
      .from("enrollments")
      .select("course_id")
      .in("course_id", ids);
    for (const r of rows ?? []) {
      const id = r.course_id as string;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  return NextResponse.json({
    courses: (courses ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      students: counts.get(c.id as string) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  const teacher = await getTeacher(req);
  if (!teacher) {
    return NextResponse.json({ error: NOT_TEACHER }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "")
    .trim()
    .slice(0, 60);
  if (!name) {
    return NextResponse.json({ error: "Enter a class name" }, { status: 400 });
  }
  const id = await findOrCreateCourse(teacher.id, name);
  if (!id) {
    return NextResponse.json(
      { error: "Could not create the class" },
      { status: 500 },
    );
  }
  return NextResponse.json({ id });
}
