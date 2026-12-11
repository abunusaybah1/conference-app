import { NextRequest, NextResponse } from "next/server";
import { parseMembers, requireCohort } from "@/lib/cohorts";
import { supabaseAdmin } from "@/lib/supabase";

type Ctx = { params: Promise<{ id: string }> };

// Add people: { text: "email, Name\nemail2 ...", role: "student" | "rep" }
export async function POST(req: NextRequest, ctx: Ctx) {
  const r = await requireCohort(req, ctx.params);
  if (r.error) return r.error;

  const body = await req.json().catch(() => ({}));
  const role = body.role === "rep" ? "rep" : "student";
  const { valid, invalid } = parseMembers(body.text);
  if (valid.length === 0) {
    return NextResponse.json(
      { error: "Enter at least one valid email address" },
      { status: 400 },
    );
  }
  if (valid.length > 300) {
    return NextResponse.json(
      { error: "Add at most 300 people at a time" },
      { status: 400 },
    );
  }

  const base = (m: { email: string }) => ({
    cohort_id: r.cohort.id,
    email: m.email,
    role,
    added_by: r.teacherId,
  });
  const named = valid
    .filter((m) => m.full_name)
    .map((m) => ({ ...base(m), full_name: m.full_name }));
  const unnamed = valid.filter((m) => !m.full_name).map(base);

  const db = supabaseAdmin();
  for (const rows of [named, unnamed]) {
    if (rows.length === 0) continue;
    const { error } = await db
      .from("cohort_members")
      .upsert(rows, { onConflict: "cohort_id,email" });
    if (error) {
      console.error("add members failed", error.message);
      return NextResponse.json(
        { error: "Could not add people" },
        { status: 500 },
      );
    }
  }
  return NextResponse.json({ added: valid.length, invalid });
}

// Change one person: { email, role?, can_start_class?, can_record?, full_name? }
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const r = await requireCohort(req, ctx.params);
  if (r.error) return r.error;

  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Missing email" }, { status: 400 });
  }
  const patch: Record<string, unknown> = {};
  if (body.role === "student" || body.role === "rep") patch.role = body.role;
  if (typeof body.can_start_class === "boolean")
    patch.can_start_class = body.can_start_class;
  if (typeof body.can_record === "boolean") patch.can_record = body.can_record;
  if (typeof body.full_name === "string") {
    patch.full_name = body.full_name.trim().slice(0, 80) || null;
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  }

  const { error } = await supabaseAdmin()
    .from("cohort_members")
    .update(patch)
    .eq("cohort_id", r.cohort.id)
    .eq("email", email);
  if (error) {
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// ?email=... removes one person from the class
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const r = await requireCohort(req, ctx.params);
  if (r.error) return r.error;

  const email = (req.nextUrl.searchParams.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Missing email" }, { status: 400 });
  }
  const { error } = await supabaseAdmin()
    .from("cohort_members")
    .delete()
    .eq("cohort_id", r.cohort.id)
    .eq("email", email);
  if (error) {
    return NextResponse.json({ error: "Could not remove" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
