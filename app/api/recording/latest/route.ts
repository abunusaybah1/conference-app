import { NextRequest, NextResponse } from "next/server";
import { getMember } from "@/lib/host-auth";
import {
  RECORDING_COLUMNS,
  RecordingRow,
  isDownloadable,
  refreshRecording,
} from "@/lib/recordings";
import { supabaseAdmin } from "@/lib/supabase";

// Recordings of the caller's own class, first part first. Used by the
// "class ended" screen, which polls this until the files are ready.
export async function GET(req: NextRequest) {
  const member = await getMember(req);
  if (!member) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }

  try {
    const db = supabaseAdmin();

    const { data, error } = await db
      .from("recordings")
      .select(RECORDING_COLUMNS)
      .eq("room_name", member.room)
      .is("deleted_at", null)
      .order("part", { ascending: true })
      .limit(20);
    if (error) throw new Error(`Database: ${error.message}`);

    // Total parts ever made for this class (deleted ones included)
    const { count: totalParts } = await db
      .from("recordings")
      .select("id", { count: "exact", head: true })
      .eq("room_name", member.room);

    const rows = await Promise.all(
      ((data ?? []) as RecordingRow[]).map((r) => refreshRecording(r)),
    );
    return NextResponse.json({
      total_parts: totalParts ?? rows.length,
      recordings: rows
        .filter((r) => r.status !== "ready" || isDownloadable(r))
        .map((r) => ({
          id: r.id,
          part: r.part,
          status: r.status,
          created_at: r.created_at,
          duration_seconds: r.duration_seconds,
          size_bytes: r.size_bytes,
          expires_at: r.expires_at,
        })),
    });
  } catch (err) {
    console.error("latest recordings failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message.slice(0, 200) : "Try again" },
      { status: 500 },
    );
  }
}
