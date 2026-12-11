import { NextRequest, NextResponse } from "next/server";
import { requireCohort } from "@/lib/cohorts";
import { supabaseAdmin } from "@/lib/supabase";

type Ctx = { params: Promise<{ id: string }> };

// The class and its people
export async function GET(req: NextRequest, ctx: Ctx) {
  const r = await requireCohort(req, ctx.params);
  if (r.error) return r.error;

  const { data, error } = await supabaseAdmin()
    .from("cohort_members")
    .select("email, full_name, role, can_start_class, can_record, joined_at")
    .eq("cohort_id", r.cohort.id)
    .order("role")
    .order("email")
    .limit(1000);
  if (error) {
    return NextResponse.json(
      { error: "Could not load members" },
      { status: 500 },
    );
  }
  return NextResponse.json({ cohort: r.cohort, members: data ?? [] });
}

// Rename, change the description, archive or restore
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const r = await requireCohort(req, ctx.params);
  if (r.error) return r.error;

  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof body.name === "string") {
    const name = body.name.trim().slice(0, 60);
    if (!name) {
      return NextResponse.json(
        { error: "Enter a class name" },
        { status: 400 },
      );
    }
    patch.name = name;
  }
  if (typeof body.description === "string") {
    patch.description = body.description.trim().slice(0, 200) || null;
  }
  if (body.status === "active" || body.status === "archived") {
    patch.status = body.status;
  }

  const { error } = await supabaseAdmin()
    .from("cohorts")
    .update(patch)
    .eq("id", r.cohort.id);
  if (error) {
    const duplicate = error.code === "23505";
    return NextResponse.json(
      {
        error: duplicate
          ? "You already have a class with that name"
          : "Could not save",
      },
      { status: duplicate ? 409 : 500 },
    );
  }
  return NextResponse.json({ ok: true });
}

// Delete the class (its people are removed; past sessions stay but lose the class)
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const r = await requireCohort(req, ctx.params);
  if (r.error) return r.error;

  const { error } = await supabaseAdmin()
    .from("cohorts")
    .delete()
    .eq("id", r.cohort.id);
  if (error) {
    return NextResponse.json({ error: "Could not delete" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
