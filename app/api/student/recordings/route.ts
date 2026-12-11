import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/teacher-auth";
import { UUID_RE } from "@/lib/courses";
import { RETENTION_DAYS } from "@/lib/retention";
import { supabaseAdmin } from "@/lib/supabase";

// Recordings of the classes this student is enrolled in.
// ?course=<id> for one class, or ?course=all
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
  const enrolled = (enr ?? []).map((e) => e.course_id as string);
  if (enrolled.length === 0) return NextResponse.json({ recordings: [] });

  const wanted = req.nextUrl.searchParams.get("course") ?? "all";
  let ids = enrolled;
  if (wanted !== "all") {
    if (!UUID_RE.test(wanted) || !enrolled.includes(wanted)) {
      return NextResponse.json(
        { error: "You are not enrolled in that class" },
        { status: 403 },
      );
    }
    ids = [wanted];
  }

  const { data: courses } = await db
    .from("courses")
    .select("id, name")
    .in("id", ids);
  const nameOf = new Map<string, string>(
    (courses ?? []).map((c) => [c.id, c.name] as [string, string]),
  );

  // Recordings only live a few days, so only look at recent sessions
  const since = new Date(
    Date.now() - (RETENTION_DAYS + 2) * 86400_000,
  ).toISOString();
  const { data: sessions } = await db
    .from("classes")
    .select("room_name, course_id")
    .in("course_id", ids)
    .gte("created_at", since)
    .limit(500);
  const courseOfRoom = new Map<string, string>(
    (sessions ?? []).map((s) => [s.room_name, s.course_id] as [string, string]),
  );
  const rooms = [...courseOfRoom.keys()];
  if (rooms.length === 0) return NextResponse.json({ recordings: [] });

  const { data: recs, error } = await db
    .from("recordings")
    .select(
      "id, room_name, part, created_at, duration_seconds, size_bytes, expires_at, host_name",
    )
    .in("room_name", rooms)
    .eq("status", "ready")
    .is("deleted_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    return NextResponse.json(
      { error: "Could not load recordings" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    recordings: (recs ?? []).map((r) => {
      const courseId = courseOfRoom.get(r.room_name) ?? "";
      return {
        ...r,
        course_id: courseId,
        course_name: nameOf.get(courseId) ?? "",
      };
    }),
  });
}
