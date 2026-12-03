import { NextRequest, NextResponse } from "next/server";
import { newRoomName, signHostKey } from "@/lib/room-keys";
import { getTeacher } from "@/lib/teacher-auth";

// Only a signed-in teacher can create a class.
export async function POST(request: NextRequest) {
  const teacher = await getTeacher(request);
  if (!teacher) {
    return NextResponse.json(
      { error: "Please sign in as a teacher" },
      { status: 401 },
    );
  }

  const room = newRoomName();
  const hostKey = signHostKey(room);

  return NextResponse.json({
    room,
    hostPath: `/room/${room}?hk=${hostKey}`,
    joinPath: `/room/${room}`,
  });
}
