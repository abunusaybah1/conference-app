import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/teacher-auth";
import { getAccess } from "@/lib/access";
import { supabaseAdmin } from "@/lib/supabase";

// Who am I and what can I do? Drives the menu and the start page.
export async function GET(req: NextRequest) {
  const account = await getAccount(req);
  if (!account) {
    return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  }
  const access = await getAccess(account);

  let startOptions = access.memberships
    .filter(
      (m) => m.role === "rep" && m.can_start_class && m.status === "active",
    )
    .map((m) => ({ id: m.cohort_id, name: m.cohort_name }));
  const isRep = startOptions.length > 0;

  if (access.isTeacher) {
    const { data } = await supabaseAdmin()
      .from("cohorts")
      .select("id, name")
      .eq("owner_id", account.id)
      .eq("status", "active")
      .order("name");
    startOptions = data ?? [];
  }

  return NextResponse.json({
    email: account.email,
    confirmed: account.confirmed,
    isTeacher: access.isTeacher,
    isRep,
    isStudent: access.memberships.length > 0,
    canStart: access.isTeacher || isRep,
    startOptions,
  });
}
