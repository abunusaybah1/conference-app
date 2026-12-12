import { NextRequest, NextResponse } from "next/server";
import { getActiveEgress, getEgressClient, startRecording } from "@/lib/egress";
import { getMember } from "@/lib/host-auth";
import { MAX_STORED_RECORDINGS } from "@/lib/retention";
import { supabaseAdmin } from "@/lib/supabase";

function fail(message: string, status = 500) {
  return NextResponse.json({ error: message.slice(0, 200) }, { status });
}

export async function POST(req: NextRequest) {
  const member = await getMember(req);
  if (!member?.isHost) return fail("Host only", 403);
  const room = member.room;

  try {
    if (await getActiveEgress(room)) return fail("Already recording", 409);

    const db = supabaseAdmin();

    // Whose class is this? The recording goes into their dashboard.
    const { data: cls, error: clsError } = await db
      .from("classes")
      .select("owner_id, allow_recording")
      .eq("room_name", room)
      .maybeSingle();
    if (clsError) return fail(`Database: ${clsError.message}`);
    if (!cls) {
      return fail(
        "This class has no owner. Start a new class from the home page.",
        409,
      );
    }

    if (!cls.allow_recording && !member.identity.startsWith("teacher:")) {
      return fail(
        "Recording is not switched on for this class. Ask your teacher.",
        403,
      );
    }

    // Free storage is limited: each account can keep a fixed number
    const { count } = await db
      .from("recordings")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", cls.owner_id)
      .is("deleted_at", null)
      .neq("status", "failed");
    if ((count ?? 0) >= MAX_STORED_RECORDINGS) {
      return fail(
        `You already have ${MAX_STORED_RECORDINGS} recordings stored. Delete some in the dashboard first.`,
        409,
      );
    }

    // Part number = every recording ever made for this class + 1.
    // Deleted and failed ones still count, so numbers never shift.
    const { count: partsSoFar, error: partError } = await db
      .from("recordings")
      .select("id", { count: "exact", head: true })
      .eq("room_name", room);
    if (partError) return fail(`Database: ${partError.message}`);

    const { egressId, filepath } = await startRecording(room);

    const { error } = await db.from("recordings").insert({
      room_name: room,
      egress_id: egressId,
      file_path: filepath,
      host_name: member.name || null,
      owner_id: cls.owner_id,
      part: (partsSoFar ?? 0) + 1,
    });

    if (error) {
      // Don't record something we can't track
      console.error("could not save recording row", error);
      await getEgressClient()
        .stopEgress(egressId)
        .catch(() => {});
      return fail(`Database: ${error.message}`);
    }

    return NextResponse.json({ egressId });
  } catch (err) {
    console.error("start recording failed", err);
    return fail(
      err instanceof Error ? err.message : "Could not start recording",
    );
  }
}
