import { NextRequest, NextResponse } from "next/server";
import { newRoomName, roomPrefix, signHostKey } from "@/lib/room-keys";
import { getAccount } from "@/lib/teacher-auth";
import { getAccess } from "@/lib/access";
import { UUID_RE } from "@/lib/cohorts";
import { MAX_CLASSES_PER_DAY, REP_MAX_SESSIONS_PER_DAY } from "@/lib/limits";
import { supabaseAdmin } from "@/lib/supabase";

// Subjects you used recently (quick-pick chips on the start page)
export async function GET(request: NextRequest) {
  const account = await getAccount(request);
  if (!account) {
    return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  }
  const { data } = await supabaseAdmin()
    .from("classes")
    .select("title, created_at")
    .eq("started_by", account.id)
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

// Start a live session. Teachers: for any of their classes (or none).
// Class reps: only for a class they are rep of, with tighter limits.
export async function POST(request: NextRequest) {
  const account = await getAccount(request);
  if (!account) {
    return NextResponse.json(
      { error: "Please sign in to start a class" },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const subject =
    String(body.subject ?? "")
      .trim()
      .slice(0, 60) || null;
  const cohortId =
    typeof body.cohortId === "string" && UUID_RE.test(body.cohortId)
      ? body.cohortId
      : null;

  const db = supabaseAdmin();
  const access = await getAccess(account);

  let ownerId: string;
  let role: "teacher" | "rep";
  let allowRecording = true;
  let dailyLimit: number;
  let className: string | null = null;

  if (access.isTeacher) {
    if (cohortId) {
           const { data: cohort } = await db
        .from("cohorts")
        .select("id, name")
        .eq("id", cohortId)
        .eq("owner_id", account.id)
        .eq("status", "active")
        .maybeSingle();
      if (!cohort) {
        return NextResponse.json({ error: "That class was not found" }, { status: 404 });
      }
      className = cohort.name as string;
    }

    ownerId = account.id;
    role = "teacher";
    dailyLimit = MAX_CLASSES_PER_DAY;
  } else {
    const rep = access.memberships.find(
      (m) =>
        m.cohort_id === cohortId &&
        m.role === "rep" &&
        m.can_start_class &&
        m.status === "active",
    );
    if (!rep) {
      return NextResponse.json(
        { error: "This account can't start live classes for that class." },
        { status: 403 },
      );
    }
    className = rep.cohort_name;
    ownerId = rep.owner_id; // the teacher owns the session and its recording
    role = "rep";
    allowRecording = rep.can_record;
    dailyLimit = REP_MAX_SESSIONS_PER_DAY;
  }

  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await db
    .from("classes")
    .select("id", { count: "exact", head: true })
    .eq("started_by", account.id)
    .gte("created_at", since);
  if ((count ?? 0) >= dailyLimit) {
    return NextResponse.json(
      {
        error: `You can start at most ${dailyLimit} live classes in 24 hours. Please try again later.`,
      },
      { status: 429 },
    );
  }

   const room = newRoomName(roomPrefix(className));
  const { error } = await db.from("classes").insert({
    room_name: room,
    owner_id: ownerId,
    title: subject,
    cohort_id: cohortId,
    started_by: account.id,
    started_by_role: role,
    allow_recording: allowRecording,
  });
  if (error) {
    console.error("could not save class", error.message);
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
