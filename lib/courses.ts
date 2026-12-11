import { supabaseAdmin } from "@/lib/supabase";

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "a@x.com, b@y.com\nc@z.com" -> valid (lowercase, no duplicates) + invalid
export function parseEmails(input: unknown): {
  valid: string[];
  invalid: string[];
} {
  const parts = (
    Array.isArray(input)
      ? input.map(String)
      : String(input ?? "").split(/[\s,;]+/)
  )
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const valid = new Set<string>();
  const invalid: string[] = [];
  for (const p of parts) {
    if (p.length <= 254 && EMAIL_RE.test(p)) valid.add(p);
    else invalid.push(p);
  }
  return { valid: [...valid], invalid };
}

// The class (Sarf, Nahw...) with this name for this teacher. Capital letters
// don't matter. Created if it doesn't exist yet.
export async function findOrCreateCourse(
  ownerId: string,
  name: string,
): Promise<string | null> {
  const db = supabaseAdmin();
  const find = async () => {
    const { data } = await db
      .from("courses")
      .select("id, name")
      .eq("owner_id", ownerId);
    const hit = (data ?? []).find(
      (c: { id: string; name: string }) =>
        c.name.toLowerCase() === name.toLowerCase(),
    );
    return hit ? (hit.id as string) : null;
  };

  const found = await find();
  if (found) return found;

  const { data, error } = await db
    .from("courses")
    .insert({ owner_id: ownerId, name })
    .select("id")
    .single();
  if (!error && data) return data.id as string;
  return find(); // someone created it at the same moment
}
