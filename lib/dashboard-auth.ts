import { NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "crypto";

// The dashboard uses the same teacher passcode as "Start a class".
export function isDashboardAuthorized(req: NextRequest): boolean {
  const expected = process.env.CREATE_PASSCODE;
  if (!expected) return false;
  const given = req.headers.get("x-passcode") ?? "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
