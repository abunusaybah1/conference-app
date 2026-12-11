"use client";

import Link from "next/link";
import { useMe } from "@/components/useMe";
import { useTeacher } from "@/components/useTeacher";

// Shows its children to teachers only. Signed-out visitors see the page's own
// sign-in form; signed-in non-teachers see a short message instead.
export default function TeacherOnly({
  children,
}: {
  children: React.ReactNode;
}) {
  const { status } = useTeacher();
  const me = useMe();

  if (status !== "in") return <>{children}</>;

  if (!me) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <p className="text-neutral-400">Loading…</p>
      </main>
    );
  }

  if (!me.isTeacher) {
    return (
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md space-y-3 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6 text-center">
          <h1 className="text-lg font-semibold">This page is for teachers</h1>
          <p className="text-sm text-neutral-400">
            Your account doesn&apos;t have access to it.
          </p>
          <Link
            href={me.canStart ? "/" : "/student"}
            className="inline-block rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium hover:bg-emerald-500"
          >
            {me.canStart ? "Go to start a class" : "Go to my classes"}
          </Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
