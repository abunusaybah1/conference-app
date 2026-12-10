import { EgressInfo, EgressStatus } from "livekit-server-sdk";
import { getEgressClient } from "@/lib/egress";
import { supabaseAdmin } from "@/lib/supabase";
import { RETENTION_HOURS } from "@/lib/retention";

export const RECORDING_COLUMNS =
  "id, room_name, egress_id, file_path, status, size_bytes, duration_seconds, host_name, created_at, expires_at, deleted_at, part, checked_at";

export type RecordingRow = {
  id: string;
  room_name: string;
  egress_id: string;
  file_path: string;
  status: "recording" | "ready" | "failed";
  size_bytes: number | null;
  duration_seconds: number | null;
  host_name: string | null;
  created_at: string;
  expires_at: string | null;
  deleted_at: string | null;
  part: number;
  checked_at: string | null;
};

// Pages that only read (students, dashboard) may ask LiveKit about an
// unfinished recording at most this often, per recording, in total.
const CHECK_EVERY_MS = 15_000;

export function isDownloadable(r: RecordingRow | null): r is RecordingRow {
  return (
    !!r &&
    r.status === "ready" &&
    !r.deleted_at &&
    !!r.expires_at &&
    new Date(r.expires_at) > new Date()
  );
}

async function settle(
  row: RecordingRow,
  patch: Partial<RecordingRow>,
): Promise<RecordingRow> {
  const db = supabaseAdmin();
  const { data } = await db
    .from("recordings")
    .update(patch)
    .eq("id", row.id)
    .eq("status", "recording")
    .select(RECORDING_COLUMNS)
    .maybeSingle();
  if (data) return data as RecordingRow;
  // Someone else settled it first: read the current state
  const { data: current } = await db
    .from("recordings")
    .select(RECORDING_COLUMNS)
    .eq("id", row.id)
    .maybeSingle();
  return (current as RecordingRow | null) ?? row;
}

// Turn what LiveKit says about a recording into our row. Used by the webhook,
// the cron job and the read-path check below.
export async function applyEgressInfo(
  row: RecordingRow,
  info: EgressInfo | undefined,
): Promise<RecordingRow> {
  if (row.status !== "recording") return row;

  if (!info) {
    // LiveKit no longer knows this recording: give up after an hour
    if (Date.now() - new Date(row.created_at).getTime() > 3600_000) {
      return settle(row, { status: "failed" });
    }
    return row;
  }

  const file = info.fileResults?.[0];
  const reachedLimit = info.status === EgressStatus.EGRESS_LIMIT_REACHED;

  if (info.status === EgressStatus.EGRESS_COMPLETE || (reachedLimit && file)) {
    const endedMs = Number(info.endedAt) / 1e6; // nanoseconds -> ms
    const ended =
      Number.isFinite(endedMs) && endedMs > 0 ? endedMs : Date.now();
    return settle(row, {
      status: "ready",
      size_bytes: file ? Number(file.size) : null,
      duration_seconds: file ? Math.round(Number(file.duration) / 1e9) : null,
      expires_at: new Date(ended + RETENTION_HOURS * 3600_000).toISOString(),
    });
  }

  if (
    info.status === EgressStatus.EGRESS_FAILED ||
    info.status === EgressStatus.EGRESS_ABORTED ||
    reachedLimit
  ) {
    console.error(
      "recording failed:",
      row.egress_id,
      EgressStatus[info.status],
      info.error,
    );
    return settle(row, { status: "failed" });
  }

  return row; // still starting, active or ending
}

// While a row says "recording", ask LiveKit whether the file is finished.
// Normally the webhook settles it first; this is the safety net. Without
// `force`, only one request per recording per CHECK_EVERY_MS actually calls
// LiveKit, no matter how many people are polling.
export async function refreshRecording(
  row: RecordingRow,
  opts: { force?: boolean } = {},
): Promise<RecordingRow> {
  if (row.status !== "recording") return row;

  if (!opts.force) {
    const cutoff = new Date(Date.now() - CHECK_EVERY_MS).toISOString();
    const { data: claimed } = await supabaseAdmin()
      .from("recordings")
      .update({ checked_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "recording")
      .or(`checked_at.is.null,checked_at.lt.${cutoff}`)
      .select("id")
      .maybeSingle();
    if (!claimed) return row; // someone checked a moment ago
  }

  const list = await getEgressClient().listEgress({ egressId: row.egress_id });
  return applyEgressInfo(row, list[0]);
}

export async function getRecording(id: string): Promise<RecordingRow | null> {
  const { data } = await supabaseAdmin()
    .from("recordings")
    .select(RECORDING_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  return data ? refreshRecording(data as RecordingRow) : null;
}
