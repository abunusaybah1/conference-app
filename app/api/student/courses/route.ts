import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/teacher-auth";
import { supabaseAdmin } from "@/lib/supabase";

// The classes this signed-in student is enrolled in (matched by email)
export async function GET(req: NextRequest) {
  const account = await getAccount(req);
  if (!account) {
    return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  }
  if (!account.confirmed) {
    return NextResponse.json(
      {
        error:
          "Please confirm your email first (check your inbox), then sign in again.",
      },
      { status: 403 },
    );
  }

  const db = supabaseAdmin();
  const { data: enr } = await db
    .from("enrollments")
    .select("course_id")
    .eq("email", account.email);
  const ids = (enr ?? []).map((e) => e.course_id as string);
  if (ids.length === 0) return NextResponse.json({ courses: [] });

  const { data: courses } = await db
    .from("courses")
    .select("id, name")
    .in("id", ids)
    .order("name");
  return NextResponse.json({ courses: courses ?? [] });
}
