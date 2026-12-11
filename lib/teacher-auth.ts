import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export type Account = { id: string; email: string; confirmed: boolean };

// Any signed-in account (teacher or student). Reads the Supabase sign-in
// token from "Authorization: Bearer ..." and asks Supabase if it is valid.
export async function getAccount(req: NextRequest): Promise<Account | null> {
  const token = (req.headers.get("authorization") ?? "").replace(
    /^Bearer /,
    "",
  );
  if (!token) return null;

  try {
    const { data, error } = await supabaseAdmin().auth.getUser(token);
    const user = data?.user;
    if (error || !user?.email) return null;
    return {
      id: user.id,
      email: user.email.toLowerCase(),
      confirmed: !!user.email_confirmed_at,
    };
  } catch {
    return null;
  }
}

export async function isTeacher(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin()
    .from("teachers")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return !!data;
}

// A signed-in account that is on the teachers list, or null
export async function getTeacher(
  req: NextRequest,
): Promise<{ id: string; email: string } | null> {
  const account = await getAccount(req);
  if (!account || !(await isTeacher(account.id))) return null;
  return { id: account.id, email: account.email };
}
