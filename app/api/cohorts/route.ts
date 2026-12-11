import { NextRequest, NextResponse } from "next/server";
import { getTeacher } from "@/lib/teacher-auth";
import { supabaseAdmin } from "@/lib/supabase";

const NOT_TEACHER = "Please sign in with a teacher account";

export async function GET(req: NextRequest) {
  const teacher = await getTeacher(req);
  if (!teacher)
    return NextResponse.json({ error: NOT_TEACHER }, { status: 401 });

  const db = supabaseAdmin();
  const { data: cohorts, error } = await db
    .from("cohorts")
    .select("id, name, description, status")
    .eq("owner_id", teacher.id)
    .order("name");
  if (error) {
    return NextResponse.json(
      { error: "Could not load classes" },
      { status: 500 },
    );
  }

  const ids = (cohorts ?? []).map((c) => c.id as string);
  const students = new Map<string, number>();
  const reps = new Map<string, number>();
  if (ids.length > 0) {
    const { data: rows } = await db
      .from("cohort_members")
      .select("cohort_id, role")
      .in("cohort_id", ids)
      .limit(5000);
    for (const r of rows ?? []) {
      const target = r.role === "rep" ? reps : students;
      const id = r.cohort_id as string;
      target.set(id, (target.get(id) ?? 0) + 1);
    }
  }

  return NextResponse.json({
    cohorts: (cohorts ?? []).map((c) => ({
      ...c,
      students: students.get(c.id as string) ?? 0,
      reps: reps.get(c.id as string) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  const teacher = await getTeacher(req);
  if (!teacher)
    return NextResponse.json({ error: NOT_TEACHER }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "")
    .trim()
    .slice(0, 60);
  const description =
    String(body.description ?? "")
      .trim()
      .slice(0, 200) || null;
  if (!name) {
    return NextResponse.json({ error: "Enter a class name" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin()
    .from("cohorts")
    .insert({ owner_id: teacher.id, name, description })
    .select("id")
    .single();
  if (error) {
    const duplicate = error.code === "23505";
    return NextResponse.json(
      {
        error: duplicate
          ? "You already have a class with that name"
          : "Could not create the class",
      },
      { status: duplicate ? 409 : 500 },
    );
  }
  return NextResponse.json({ id: data.id });
}
