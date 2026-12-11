"use client";

import { useEffect, useState } from "react";
import TeacherLogin from "@/components/TeacherLogin";
import { useTeacher } from "@/components/useTeacher";
import { useMe } from "@/components/useMe";
import { CopyIcon } from "@/components/room/icons";

const field =
  "w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600";

export default function Home() {
  const teacher = useTeacher();
  const me = useMe();
  const { status, authFetch } = teacher;

  const [pick, setPick] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [links, setLinks] = useState<{
    host: string;
    join: string;
    label: string;
  } | null>(null);

  const canStart = me?.canStart ?? false;

  // Recent subjects, as quick-pick chips
  useEffect(() => {
    if (!canStart) return;
    let alive = true;
    authFetch("/api/rooms")
      .then((r) => r.json())
      .then((d) => {
        if (alive) setRecent(d.titles ?? []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [canStart, authFetch]);

  const options = me?.startOptions ?? [];
  const cohortId =
    pick ?? (options.length === 1 && !me?.isTeacher ? options[0].id : "");

  async function create() {
    setLoading(true);
    setError("");
    try {
      const res = await authFetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cohortId: cohortId || null, subject }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error ?? "Something went wrong");
      const className = options.find((o) => o.id === cohortId)?.name ?? "";
      setLinks({
        host: window.location.origin + data.hostPath,
        join: window.location.origin + data.joinPath,
        label: [className, subject.trim()].filter(Boolean).join(" · "),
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

  if (status === "loading" || (status === "in" && !me)) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <p className="text-neutral-400">Loading…</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <p className="max-w-sm text-center text-sm text-red-400">
          {teacher.error}
        </p>
      </main>
    );
  }

  if (status === "out") {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <TeacherLogin
          title="Live classes"
          onSignIn={teacher.signIn}
          onSignUp={teacher.signUp}
          onReset={teacher.sendReset}
        />
      </main>
    );
  }

  // Signed in, but not allowed to start classes
  if (me && !me.canStart) {
    return (
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md space-y-2 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6 text-center">
          <h1 className="text-lg font-semibold">
            Your account can&apos;t start live classes
          </h1>
          <p className="text-sm text-neutral-400">
            {!me.confirmed
              ? "Please confirm your email first (check your inbox), then sign in again."
              : me.isStudent
                ? "Use “My classes” in the menu to see your recordings. To join a live class, open the link your teacher shared."
                : "Ask your teacher to add your email to a class."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Start a live class
          </h1>
          <p className="text-sm text-neutral-400">
            Signed in as {teacher.email}
          </p>
        </div>

        {!links && (
          <div className="space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-5">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="class">
                Class
              </label>
              <select
                id="class"
                value={cohortId}
                onChange={(e) => setPick(e.target.value)}
                className={field}
              >
                {(me?.isTeacher || options.length !== 1) && (
                  <option value="">
                    {me?.isTeacher
                      ? "No class (students won't see it)"
                      : "Choose your class"}
                  </option>
                )}
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              {me?.isTeacher && options.length === 0 && (
                <p className="text-xs text-neutral-500">
                  You have no classes yet. Create one in Classes (menu).
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="subject">
                Subject
              </label>
              <input
                id="subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={60}
                placeholder="e.g. Sarf, Nahw, Tajweed rules"
                className={field}
              />
              {recent.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {recent.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSubject(t)}
                      className="rounded-full bg-neutral-800 px-3 py-1.5 text-xs text-neutral-200 hover:bg-neutral-700"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={create}
              disabled={loading || (!me?.isTeacher && !cohortId)}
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
                {links.label ? `${links.label} · host link` : "Your host link"}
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
      </div>
    </main>
  );
}
