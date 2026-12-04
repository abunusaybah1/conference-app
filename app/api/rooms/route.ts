import { NextRequest, NextResponse } from "next/server";
import { newRoomName, signHostKey } from "@/lib/room-keys";
import { getTeacher } from "@/lib/teacher-auth";
import { supabaseAdmin } from "@/lib/supabase";

// Any signed-in account can create a class. We remember who owns it, so the
// recordings end up in that person's dashboard only.
export async function POST(request: NextRequest) {
  const teacher = await getTeacher(request);
  if (!teacher) {
    return NextResponse.json(
      { error: "Please sign in to start a class" },
      { status: 401 },
    );
  }

  const room = newRoomName();

  try {
    const { error } = await supabaseAdmin()
      .from("classes")
      .insert({ room_name: room, owner_id: teacher.id });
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
