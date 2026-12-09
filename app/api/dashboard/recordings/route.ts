import { NextRequest, NextResponse } from "next/server";
import { getTeacher } from "@/lib/teacher-auth";
import {
  RECORDING_COLUMNS,
  RecordingRow,
  isDownloadable,
  refreshRecording,
} from "@/lib/recordings";
import { supabaseAdmin } from "@/lib/supabase";

// All saved recordings, newest first. Protected by the teacher passcode.
export async function GET(req: NextRequest) {
  const teacher = await getTeacher(req);
  if (!teacher) {
    return NextResponse.json(
      { error: "Please sign in again" },
      { status: 401 },
    );
  }

  try {
    const { data, error } = await supabaseAdmin()
      .from("recordings")
      .select(RECORDING_COLUMNS)
      .eq("owner_id", teacher.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(`Database: ${error.message}`);

    const rows = await Promise.all(
      ((data ?? []) as RecordingRow[]).map((r) =>
        refreshRecording(r).catch(() => r),
      ),
    );

    // Class names, for the dashboard headers
    const roomNames = [...new Set(rows.map((r) => r.room_name))];
    const titles = new Map<string, string>();
    if (roomNames.length > 0) {
      const { data: cls } = await supabaseAdmin()
        .from("classes")
        .select("room_name, title")
        .in("room_name", roomNames);
      for (const c of cls ?? []) {
        if (c.title) titles.set(c.room_name, c.title);
      }
    }

    return NextResponse.json({
      recordings: rows
        .filter((r) => r.status !== "ready" || isDownloadable(r))
        .map((r) => ({
          id: r.id,
          room_name: r.room_name,
          part: r.part,
          status: r.status,
          created_at: r.created_at,
          host_name: r.host_name,
          duration_seconds: r.duration_seconds,
          size_bytes: r.size_bytes,
          expires_at: r.expires_at,
          class_title: titles.get(r.room_name) ?? null,
        })),
    });
  } catch (err) {
    console.error("dashboard list failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message.slice(0, 200) : "Try again" },
      { status: 500 },
    );
  }
}
