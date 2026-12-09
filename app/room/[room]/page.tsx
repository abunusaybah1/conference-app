import { Suspense } from "react";
import RoomShell from "./RoomShell";
import { ROOM_NAME_RE } from "@/lib/room-keys";
import { supabaseAdmin } from "@/lib/supabase";

type Props = {
  params: Promise<{ room: string }>;
  searchParams: Promise<{ hk?: string }>;
};

async function RoomLoader({ params, searchParams }: Props) {
  const { room } = await params;
  const { hk } = await searchParams;

  let title = "";
  if (ROOM_NAME_RE.test(room)) {
    const { data } = await supabaseAdmin()
      .from("classes")
      .select("title")
      .eq("room_name", room)
      .maybeSingle();
    title = data?.title ?? "";
  }

  return <RoomShell room={room} hostKey={hk ?? ""} title={title} />;
}

export default function RoomPage(props: Props) {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh bg-neutral-950 text-neutral-100 flex items-center justify-center">
          <p className="text-neutral-400">Loading class…</p>
        </main>
      }
    >
      <RoomLoader {...props} />
    </Suspense>
  );
}
