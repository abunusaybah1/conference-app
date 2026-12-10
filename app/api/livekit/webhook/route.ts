import { NextRequest, NextResponse } from "next/server";
import { WebhookReceiver } from "livekit-server-sdk";
import {
  RECORDING_COLUMNS,
  RecordingRow,
  applyEgressInfo,
} from "@/lib/recordings";
import { supabaseAdmin } from "@/lib/supabase";

// LiveKit calls this when something happens. We only care about a recording
// finishing, so its row becomes "ready" (or "failed") within seconds.
export async function POST(req: NextRequest) {
  const body = await req.text(); // must be the raw body for the signature check
  const authorization = req.headers.get("authorization") ?? "";

  let event;
  try {
    event = await new WebhookReceiver(
      process.env.LIVEKIT_API_KEY!,
      process.env.LIVEKIT_API_SECRET!,
    ).receive(body, authorization);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  if (event.event !== "egress_ended" || !event.egressInfo) {
    return NextResponse.json({ ok: true }); // not for us
  }

  try {
    const info = event.egressInfo;
    const { data, error } = await supabaseAdmin()
      .from("recordings")
      .select(RECORDING_COLUMNS)
      .eq("egress_id", info.egressId)
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (data) await applyEgressInfo(data as RecordingRow, info);
    else console.error("webhook: no recording for egress", info.egressId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("webhook failed", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 }); // LiveKit retries
  }
}
