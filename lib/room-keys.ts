import crypto from "crypto";

export const ROOM_NAME_RE = /^[a-z0-9]{1,8}-[a-f0-9]{10}$/;

// "Uthman 1" -> "u1", "Tajweed class" -> "tc", "Arabiyyah · Class 2" -> "ac2"
export function roomPrefix(name?: string | null): string {
  const parts =
    String(name ?? "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z]+|[0-9]+/g) ?? [];
  const prefix = parts
    .map((p) => (/^[0-9]+$/.test(p) ? p : p[0]))
    .join("")
    .slice(0, 8);
  return prefix || "c";
}

function secret() {
  const s = process.env.ROOM_KEY_SECRET;
  if (!s) throw new Error("ROOM_KEY_SECRET is not set");
  return s;
}


export function newRoomName(prefix = "c") {
  return `${prefix}-${crypto.randomBytes(5).toString("hex")}`;
}

export function signHostKey(room: string) {
  return crypto.createHmac("sha256", secret()).update(room).digest("hex");
}

export function verifyHostKey(room: string, key: string) {
  const expected = Buffer.from(signHostKey(room));
  const given = Buffer.from(key);
  return (
    expected.length === given.length && crypto.timingSafeEqual(expected, given)
  );
}
