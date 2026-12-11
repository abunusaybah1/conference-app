import { NextRequest, NextResponse } from "next/server";
import { newRoomName, signHostKey } from "@/lib/room-keys";
import { getAccount, getTeacher, isTeacher } from "@/lib/teacher-auth";
import { findOrCreateCourse } from "@/lib/courses";
import { MAX_CLASSES_PER_DAY } from "@/lib/retention";
import { supabaseAdmin } from "@/lib/supabase";

// Your most recent class names (for the quick-pick chips on the start page)
export async function GET(request: NextRequest) {
  const teacher = await getTeacher(request);
  if (!teacher) {
    return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  }

  const { data } = await supabaseAdmin()
    .from("classes")
    .select("title, created_at")
    .eq("owner_id", teacher.id)
    .not("title", "is", null)
    .order("created_at", { ascending: false })
    .limit(50);

  const seen = new Set<string>();
  const titles: string[] = [];
  for (const row of data ?? []) {
    const t = String(row.title);
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(t);
    if (titles.length >= 6) break;
  }
  return NextResponse.json({ titles });
}

// Only teachers can create classes. We remember who owns it, so the
// recordings end up in that person's dashboard only.
export async function POST(request: NextRequest) {
  const account = await getAccount(request);
  if (!account) {
    return NextResponse.json(
      { error: "Please sign in to start a class" },
      { status: 401 },
    );
  }
  if (!(await isTeacher(account.id))) {
    return NextResponse.json(
      {
        error:
          "This account is not set up to start classes. Students: open the student page instead.",
      },
      { status: 403 },
    );
  }

  const db = supabaseAdmin();

  // Daily cap per account
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await db
    .from("classes")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", account.id)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_CLASSES_PER_DAY) {
    return NextResponse.json(
      {
        error: `You have started ${MAX_CLASSES_PER_DAY} classes in the last 24 hours. Please try again later.`,
      },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const title =
    String(body.title ?? "")
      .trim()
      .slice(0, 60) || null;

  const room = newRoomName();

  try {
    const courseId = title ? await findOrCreateCourse(account.id, title) : null;
    const { error } = await db.from("classes").insert({
      room_name: room,
      owner_id: account.id,
      title,
      course_id: courseId,
    });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("could not save class", err);
    return NextResponse.json(
      { error: "Could not create the class. Try again." },
      { status: 500 },
    );
  }

  const hostKey = signHostKey(room);
  return NextResponse.json({
    room,
    hostPath: `/room/${room}?hk=${hostKey}`,
    joinPath: `/room/${room}`,
  });
}
