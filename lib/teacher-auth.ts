import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

// Who is calling? Reads the Supabase sign-in token from
// "Authorization: Bearer ..." and asks Supabase whether it is valid.
// Returns null when nobody (or nobody allowed) is signed in.
//
// Optional: set TEACHER_EMAILS="a@x.com,b@y.com" to only let those accounts in,
// even if someone else manages to create an account.
export async function getTeacher(
  req: NextRequest,
): Promise<{ id: string; email: string } | null> {
  const token = (req.headers.get("authorization") ?? "").replace(
    /^Bearer /,
    "",
  );
  if (!token) return null;

  try {
    const { data, error } = await supabaseAdmin().auth.getUser(token);
    const user = data?.user;
    if (error || !user?.email) return null;

    const allowed = (process.env.TEACHER_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(user.email.toLowerCase())) {
      return null;
    }
    return { id: user.id, email: user.email };
  } catch {
    return null;
  }
}
