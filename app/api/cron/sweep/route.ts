import { NextRequest, NextResponse } from "next/server";
import { RoomServiceClient } from "livekit-server-sdk";
import { MAX_CLASS_MINUTES } from "@/lib/limits";

// Ends live classes that have been running far too long (forgotten rooms)
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const svc = new RoomServiceClient(
    process.env.LIVEKIT_URL!,
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!,
  );
  const limitMs = (MAX_CLASS_MINUTES + 15) * 60_000;
  let ended = 0;
  try {
    for (const r of await svc.listRooms()) {
      const startedMs = Number(r.creationTime) * 1000;
      if (startedMs > 0 && Date.now() - startedMs > limitMs) {
        await svc.deleteRoom(r.name);
        ended++;
      }
    }
  } catch (e) {
    console.error("sweep failed", e);
    return NextResponse.json({ error: "Sweep failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ended });
}
