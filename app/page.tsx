"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import TeacherLogin from "@/components/TeacherLogin";
import { useTeacher } from "@/components/useTeacher";
import { CopyIcon } from "@/components/room/icons";

export default function Home() {
  const teacher = useTeacher();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [links, setLinks] = useState<{ host: string; join: string } | null>(
    null,
  );
  const [title, setTitle] = useState("");
  const [recent, setRecent] = useState<string[]>([]);

  const { status, authFetch } = teacher;

  // Quick-pick chips from your earlier classes
  useEffect(() => {
    if (status !== "in") return;
    let cancelled = false;
    authFetch("/api/rooms")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setRecent(d.titles ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, authFetch]);

  async function create() {
    setLoading(true);
    setError("");
    try {
      const res = await teacher.authFetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error ?? "Something went wrong");
      setLinks({
        host: window.location.origin + data.hostPath,
        join: window.location.origin + data.joinPath,
      });
    } catch {
      setError("Network error. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(which: "host" | "join", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      // clipboard blocked: the link is still selectable
    }
  }

  if (teacher.status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <p className="text-neutral-400">Loading…</p>
      </main>
    );
  }

  if (teacher.status === "error") {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <p className="max-w-sm text-center text-sm text-red-400">
          {teacher.error}
        </p>
      </main>
    );
  }

  if (teacher.status === "out") {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <TeacherLogin
          title="Live classes"
          onSignIn={teacher.signIn}
          onSignUp={teacher.signUp}
          onReset={teacher.sendReset}
        />{" "}
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              Start a live class
            </h1>
            <p className="text-sm text-neutral-400">
              Signed in as {teacher.email}
            </p>
          </div>
          <button
            onClick={() => teacher.signOut()}
            className="shrink-0 rounded-full border border-neutral-700 px-3.5 py-2 text-sm hover:bg-neutral-800"
          >
            Sign out
          </button>
        </div>

        {!links && (
          <div className="space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-5">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="class-title">
                Class name
              </label>
              <input
                id="class-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                placeholder="e.g. Sarf, Nahw, Arabiyyah · Class 2"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
              />
              {recent.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {recent.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTitle(t)}
                      className="rounded-full bg-neutral-800 px-3 py-1.5 text-xs text-neutral-200 hover:bg-neutral-700"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="text-sm text-neutral-400">
              You will get a host link for you and a student link to share.
            </p>
            <button
              onClick={create}
              disabled={loading}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Creating…" : "Start class"}
            </button>
            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        )}

        {links && (
          <div className="space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-5 text-sm">
            <div className="space-y-2">
              <p className="font-medium">
                {title.trim()
                  ? `${title.trim()} · host link`
                  : "Your host link"}
              </p>
              <p className="text-xs text-neutral-400">Keep this private.</p>
              <p className="break-all rounded-xl bg-neutral-950 p-3 text-neutral-300">
                {links.host}
              </p>
              <div className="flex gap-2">
                <a
                  href={links.host}
                  className="flex-1 rounded-xl bg-emerald-600 px-3 py-2.5 text-center font-medium hover:bg-emerald-500"
                >
                  Open as host
                </a>
                <button
                  onClick={() => copy("host", links.host)}
                  className="flex items-center gap-2 rounded-xl border border-neutral-700 px-3 py-2.5 hover:bg-neutral-800"
                >
                  <CopyIcon className="h-4 w-4" />
                  {copied === "host" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-neutral-800 pt-4">
              <p className="font-medium">Student link</p>
              <p className="text-xs text-neutral-400">Share this one.</p>
              <p className="break-all rounded-xl bg-neutral-950 p-3 text-neutral-300">
                {links.join}
              </p>
              <button
                onClick={() => copy("join", links.join)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-700 px-3 py-2.5 hover:bg-neutral-800"
              >
                <CopyIcon className="h-4 w-4" />
                {copied === "join" ? "Copied" : "Copy student link"}
              </button>
            </div>

            <button
              onClick={() => setLinks(null)}
              className="w-full rounded-xl border border-neutral-800 px-3 py-2.5 text-neutral-400 hover:bg-neutral-800"
            >
              Create another class
            </button>
          </div>
        )}

        <p className="text-center text-sm text-neutral-500">
          <Link href="/dashboard" className="underline hover:text-neutral-300">
            Recordings
          </Link>
          {" · "}
          <Link href="/students" className="underline hover:text-neutral-300">
            Students
          </Link>
          {" · "}
          <Link href="/student" className="underline hover:text-neutral-300">
            I&apos;m a student
          </Link>
        </p>
      </div>
    </main>
  );
}
