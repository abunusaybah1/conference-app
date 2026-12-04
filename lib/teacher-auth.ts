import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

// Who is calling? Reads the Supabase sign-in token from
// "Authorization: Bearer ..." and asks Supabase whether it is valid.
// Returns null when nobody is signed in.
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
    return { id: user.id, email: user.email };
  } catch {
    return null;
  }
}
