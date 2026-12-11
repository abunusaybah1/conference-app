import { NextRequest, NextResponse } from "next/server";
import { getTeacher } from "@/lib/teacher-auth";
import { UUID_RE, parseEmails } from "@/lib/courses";
import { supabaseAdmin } from "@/lib/supabase";

type Ctx = { params: Promise<{ id: string }> };
type Course = { id: string; name: string };

// Finds the class and checks it belongs to the signed-in teacher
async function load(
  req: NextRequest,
  ctx: Ctx,
): Promise<
  | { error: NextResponse; course?: undefined }
  | { error?: undefined; course: Course }
> {
  const teacher = await getTeacher(req);
  if (!teacher) {
    return {
      error: NextResponse.json(
        { error: "Please sign in with a teacher account" },
        { status: 401 },
      ),
    };
  }
  const { id } = await ctx.params;
  const notFound = {
    error: NextResponse.json({ error: "Class not found" }, { status: 404 }),
  };
  if (!UUID_RE.test(id)) return notFound;

  const { data } = await supabaseAdmin()
    .from("courses")
    .select("id, name")
    .eq("id", id)
    .eq("owner_id", teacher.id)
    .maybeSingle();
  return data ? { course: data as Course } : notFound;
}

// The students of this class
export async function GET(req: NextRequest, ctx: Ctx) {
  const r = await load(req, ctx);
  if (r.error) return r.error;

  const { data, error } = await supabaseAdmin()
    .from("enrollments")
    .select("email")
    .eq("course_id", r.course.id)
    .order("email")
    .limit(1000);
  if (error) {
    return NextResponse.json(
      { error: "Could not load students" },
      { status: 500 },
    );
  }
  return NextResponse.json({ course: r.course, students: data ?? [] });
}

// Add students: { emails: "a@x.com, b@y.com ..." }
export async function POST(req: NextRequest, ctx: Ctx) {
  const r = await load(req, ctx);
  if (r.error) return r.error;

  const body = await req.json().catch(() => ({}));
  const { valid, invalid } = parseEmails(body.emails);
  if (valid.length === 0) {
    return NextResponse.json(
      { error: "Enter at least one valid email address" },
      { status: 400 },
    );
  }
  if (valid.length > 200) {
    return NextResponse.json(
      { error: "Add at most 200 emails at a time" },
      { status: 400 },
    );
  }

  const { error } = await supabaseAdmin()
    .from("enrollments")
    .upsert(
      valid.map((email) => ({ course_id: r.course.id, email })),
      { onConflict: "course_id,email", ignoreDuplicates: true },
    );
  if (error) {
    console.error("enroll failed", error.message);
    return NextResponse.json(
      { error: "Could not add students" },
      { status: 500 },
    );
  }
  return NextResponse.json({ added: valid.length, invalid });
}

// ?email=...  removes one student. Without it, deletes the whole class.
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const r = await load(req, ctx);
  if (r.error) return r.error;

  const db = supabaseAdmin();
  const email = req.nextUrl.searchParams.get("email");
  const result = email
    ? await db
        .from("enrollments")
        .delete()
        .eq("course_id", r.course.id)
        .eq("email", email.trim().toLowerCase())
    : await db.from("courses").delete().eq("id", r.course.id);
  if (result.error) {
    return NextResponse.json({ error: "Could not delete" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
