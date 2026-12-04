import { NextRequest, NextResponse } from "next/server";
import { getTeacher } from "@/lib/teacher-auth";
import { RECORDING_BUCKET, supabaseAdmin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Delete a recording now (file and entry).
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const teacher = await getTeacher(req);
  if (!teacher) {
    return NextResponse.json(
      { error: "Please sign in again" },
      { status: 401 },
    );
  }
  const { id } = await params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const db = supabaseAdmin();
  const { data: rec } = await db
    .from("recordings")
    .select("file_path")
    .eq("id", id)
    .eq("owner_id", teacher.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!rec) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { error } = await db.storage
    .from(RECORDING_BUCKET)
    .remove([rec.file_path]);
  if (error) {
    console.error("could not delete file", rec.file_path, error);
    return NextResponse.json(
      { error: "Could not delete the file" },
      { status: 500 },
    );
  }

  await db
    .from("recordings")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  return NextResponse.json({ ok: true });
}
