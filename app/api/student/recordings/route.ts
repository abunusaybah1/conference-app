import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/teacher-auth";
import { getAccess } from "@/lib/access";
import { UUID_RE } from "@/lib/cohorts";
import { RETENTION_DAYS } from "@/lib/retention";
import { supabaseAdmin } from "@/lib/supabase";

// Recordings of the classes this person belongs to.
// ?course=<class id> for one class, or ?course=all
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

  const access = await getAccess(account);
  const enrolled = access.memberships.map((m) => m.cohort_id);
  if (enrolled.length === 0) return NextResponse.json({ recordings: [] });

  const wanted = req.nextUrl.searchParams.get("course") ?? "all";
  let ids = enrolled;
  if (wanted !== "all") {
    if (!UUID_RE.test(wanted) || !enrolled.includes(wanted)) {
      return NextResponse.json(
        { error: "You are not in that class" },
        { status: 403 },
      );
    }
    ids = [wanted];
  }
  const nameOf = new Map(
    access.memberships.map((m) => [m.cohort_id, m.cohort_name]),
  );

  const db = supabaseAdmin();
  // Recordings only live a few days, so only look at recent sessions
  const since = new Date(
    Date.now() - (RETENTION_DAYS + 2) * 86400_000,
  ).toISOString();
  const { data: sessions } = await db
    .from("classes")
    .select("room_name, cohort_id, title")
    .in("cohort_id", ids)
    .gte("created_at", since)
    .limit(500);
  const sessionOf = new Map<
    string,
    { cohort_id: string; title: string | null }
  >(
    (sessions ?? []).map(
      (s) =>
        [s.room_name, { cohort_id: s.cohort_id, title: s.title }] as [
          string,
          never,
        ],
    ),
  );
  const rooms = [...sessionOf.keys()];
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
      const s = sessionOf.get(r.room_name);
      const cohortId = s?.cohort_id ?? "";
      return {
        ...r,
        course_id: cohortId,
        course_name: nameOf.get(cohortId) ?? "",
        subject: s?.title ?? null,
      };
    }),
  });
}
