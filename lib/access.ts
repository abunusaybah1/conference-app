import { supabaseAdmin } from "@/lib/supabase";
import { Account, isTeacher } from "@/lib/teacher-auth";

export type Membership = {
  cohort_id: string;
  cohort_name: string;
  owner_id: string;
  status: "active" | "archived";
  role: "student" | "rep";
  can_start_class: boolean;
  can_record: boolean;
};

export type Access = { isTeacher: boolean; memberships: Membership[] };

// What can this account do? Memberships are matched by email, so only a
// confirmed email counts.
export async function getAccess(account: Account): Promise<Access> {
  const db = supabaseAdmin();
  const teacher = await isTeacher(account.id);
  if (!account.confirmed) return { isTeacher: teacher, memberships: [] };

  const { data: rows } = await db
    .from("cohort_members")
    .select("cohort_id, role, can_start_class, can_record, user_id")
    .eq("email", account.email);
  const members = rows ?? [];
  if (members.length === 0) return { isTeacher: teacher, memberships: [] };

  const { data: cohorts } = await db
    .from("cohorts")
    .select("id, name, owner_id, status")
    .in(
      "id",
      members.map((m) => m.cohort_id as string),
    );
  const byId = new Map<
    string,
    { name: string; owner_id: string; status: "active" | "archived" }
  >((cohorts ?? []).map((c) => [c.id, c] as [string, never]));

  if (members.some((m) => !m.user_id)) {
    await db
      .from("cohort_members")
      .update({ user_id: account.id, joined_at: new Date().toISOString() })
      .eq("email", account.email)
      .is("user_id", null);
  }

  const memberships: Membership[] = members.flatMap((m) => {
    const c = byId.get(m.cohort_id as string);
    return c
      ? [
          {
            cohort_id: m.cohort_id as string,
            cohort_name: c.name,
            owner_id: c.owner_id,
            status: c.status,
            role: m.role as "student" | "rep",
            can_start_class: !!m.can_start_class,
            can_record: !!m.can_record,
          },
        ]
      : [];
  });
  memberships.sort((a, b) => a.cohort_name.localeCompare(b.cohort_name));
  return { isTeacher: teacher, memberships };
}
