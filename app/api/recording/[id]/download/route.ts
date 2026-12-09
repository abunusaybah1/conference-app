import { NextRequest, NextResponse } from "next/server";
import { RECORDING_BUCKET, supabaseAdmin } from "@/lib/supabase";
import { getRecording, isDownloadable } from "@/lib/recordings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rec = await getRecording(id);
  if (!isDownloadable(rec)) {
    return NextResponse.json(
      { error: "This recording is no longer available" },
      { status: 410 },
    );
  }

   const db = supabaseAdmin();
   const { data: cls } = await db
     .from("classes")
     .select("title")
     .eq("room_name", rec.room_name)
     .maybeSingle();
   const slug =
     (cls?.title ?? "")
       .toLowerCase()
       .replace(/[^a-z0-9]+/g, "-")
       .replace(/^-+|-+$/g, "")
       .slice(0, 40) || "class";

   const { data, error } = await db.storage
     .from(RECORDING_BUCKET)
     .createSignedUrl(rec.file_path, 60, {
       download: `${slug}-${rec.created_at.slice(0, 10)}-part${rec.part}.ogg`,
     });

  if (error || !data) {
    console.error("signed url failed", error);
    return NextResponse.json(
      { error: "Could not prepare download" },
      { status: 500 },
    );
  }

  return NextResponse.redirect(data.signedUrl, 302);
}
