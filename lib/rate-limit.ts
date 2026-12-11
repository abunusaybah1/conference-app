import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded
    ? forwarded.split(",")[0]
    : (req.headers.get("x-real-ip") ?? "unknown");
  return ip.trim();
}

// true = allowed. If the counter itself breaks we let people through, so a
// database hiccup never blocks a live class.
export async function allow(
  key: string,
  windowSeconds: number,
  limit: number,
): Promise<boolean> {
  try {
    const { data, error } = await supabaseAdmin().rpc("hit_rate_limit", {
      p_key: key,
      p_window_seconds: windowSeconds,
      p_limit: limit,
    });
    if (error) {
      console.error("rate limit error", error.message);
      return true;
    }
    return data !== false;
  } catch (e) {
    console.error("rate limit failed", e);
    return true;
  }
}
