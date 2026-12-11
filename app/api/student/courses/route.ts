import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/teacher-auth";
import { getAccess } from "@/lib/access";

// The classes this signed-in person belongs to (matched by email)
export async function GET(req: NextRequest) {
  const account = await getAccount(req);
  if (!account) {
    return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  }
  if (!account.confirmed) {
    return NextResponse.json(
      {
        error:
          "Please confirm your email first (check your inbox), then sign in again.",
      },
      { status: 403 },
    );
  }
  const access = await getAccess(account);
  return NextResponse.json({
    courses: access.memberships.map((m) => ({
      id: m.cohort_id,
      name: m.cohort_name,
      role: m.role,
    })),
  });
}
