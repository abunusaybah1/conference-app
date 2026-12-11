import { NextRequest, NextResponse } from "next/server";
import { getTeacher } from "@/lib/teacher-auth";
import { supabaseAdmin } from "@/lib/supabase";

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMAIL_G = /[^\s@<>,;()"']+@[^\s@<>,;()"']+\.[^\s@<>,;()"']+/g;

export type NewMember = { email: string; full_name: string | null };

// One person per line: "email", "email, Full Name" or "Full Name <email>".
// Several emails on one line (comma or space separated) also work.
export function parseMembers(input: unknown): {
  valid: NewMember[];
  invalid: string[];
} {
  const seen = new Map<string, string | null>();
  const invalid: string[] = [];
  for (const raw of String(input ?? "").split(/\r?\n|;/)) {
    const line = raw.trim();
    if (!line) continue;
    const found = line.match(EMAIL_G);
    if (!found) {
      invalid.push(line.slice(0, 60));
      continue;
    }
    const emails = [...new Set(found.map((e) => e.toLowerCase()))];
    const name =
      emails.length === 1
        ? line
            .replace(found[0], " ")
            .replace(/[<>,()"']/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 80) || null
        : null;
    for (const email of emails) {
      if (email.length <= 254 && !seen.has(email)) seen.set(email, name);
    }
  }
  return {
    valid: [...seen].map(([email, full_name]) => ({ email, full_name })),
    invalid,
  };
}

export type Cohort = {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  owner_id: string;
};

type Found =
  | { error: NextResponse; cohort?: undefined; teacherId?: undefined }
  | { error?: undefined; cohort: Cohort; teacherId: string };

// Signed-in teacher + a class that belongs to them
export async function requireCohort(
  req: NextRequest,
  params: Promise<{ id: string }>,
): Promise<Found> {
  const teacher = await getTeacher(req);
  if (!teacher) {
    return {
      error: NextResponse.json(
        { error: "Please sign in with a teacher account" },
        { status: 401 },
      ),
    };
  }
  const { id } = await params;
  const notFound: Found = {
    error: NextResponse.json({ error: "Class not found" }, { status: 404 }),
  };
  if (!UUID_RE.test(id)) return notFound;

  const { data } = await supabaseAdmin()
    .from("cohorts")
    .select("id, name, description, status, owner_id")
    .eq("id", id)
    .eq("owner_id", teacher.id)
    .maybeSingle();
  return data ? { cohort: data as Cohort, teacherId: teacher.id } : notFound;
}
