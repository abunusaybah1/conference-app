"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTeacher } from "@/components/useTeacher";
import { useMe } from "@/components/useMe";

// No menu inside a live class or on the password-reset page
const HIDDEN = ["/room", "/recording", "/api/recording", "/reset-password"];

export default function AppNav({ force = false }: { force?: boolean }) {
  const pathname = usePathname();
  const account = useTeacher();
  const me = useMe();

  if (
    !force &&
    HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    return null;
  }
  if (account.status !== "in") return null;

  const links: { href: string; label: string }[] = [];
  let roleLabel = "";
  if (me?.isTeacher) {
    roleLabel = "Teacher";
    links.push(
      { href: "/", label: "Start a class" },
      { href: "/dashboard", label: "Recordings" },
      { href: "/classes", label: "Classes" },
    );
  } else if (me?.isRep) {
    roleLabel = "Class rep";
    links.push(
      { href: "/", label: "Start a class" },
      { href: "/student", label: "My classes" },
    );
  } else if (me) {
    roleLabel = "Student";
    links.push({ href: "/student", label: "My classes" });
  }

  return (
    <nav className="sticky top-0 z-20 flex items-center gap-3 border-b border-neutral-800 bg-neutral-950/90 px-4 py-2.5 backdrop-blur">
      <span className="shrink-0 text-sm font-semibold">Live Class</span>
      <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {links.map((l) => {
          const active = pathname === l.href;
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${
                active
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"
              }`}
            >
              {l.label}
            </Link>
          );
        })}
      </div>
      {roleLabel && (
        <span className="hidden shrink-0 rounded-full bg-neutral-900 px-2.5 py-1 text-xs text-neutral-400 sm:block">
          {roleLabel}
        </span>
      )}
      <button
        onClick={() => account.signOut()}
        className="shrink-0 rounded-full border border-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-800"
      >
        Sign out
      </button>
    </nav>
  );
}
