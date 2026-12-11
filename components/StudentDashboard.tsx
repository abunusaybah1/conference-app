"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import TeacherLogin from "@/components/TeacherLogin";
import { useTeacher } from "@/components/useTeacher";
import { RETENTION_DAYS } from "@/lib/retention";
import { CopyIcon, DownloadIcon, LockIcon } from "@/components/room/icons";

type Course = { id: string; name: string };
type Item = {
  id: string;
  room_name: string;
  part: number;
  created_at: string;
  host_name: string | null;
  duration_seconds: number | null;
  size_bytes: number | null;
  expires_at: string | null;
  course_id: string;
  course_name: string;
};

function fmtDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDuration(s: number | null) {
  return s ? `${Math.max(1, Math.round(s / 60))} min` : "";
}

function fmtSize(b: number | null) {
  return b ? `${(b / 1_048_576).toFixed(1)} MB` : "";
}

function timeLeft(iso: string | null, now: number) {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "Expired";
  const h = Math.floor(ms / 3600_000);
  if (h >= 48) return `${Math.floor(h / 24)} days left`;
  return h >= 1 ? `${h}h left` : "Under 1h left";
}

export default function StudentDashboard() {
  const account = useTeacher();
  const { status, authFetch } = account;

  const [courses, setCourses] = useState<Course[] | null>(null);
  const [selected, setSelected] = useState("all");
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [now, setNow] = useState(0);

  // 1) Which classes am I in?
  useEffect(() => {
    if (status !== "in") return;
    let alive = true;
    authFetch("/api/student/courses")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) {
          setError(data.error ?? "Could not load your classes");
          setCourses([]);
          return;
        }
        const list: Course[] = data.courses ?? [];
        setCourses(list);
        if (list.length === 1) setSelected(list[0].id);
      })
      .catch(() => {
        if (alive) {
          setError("Network error. Check your connection.");
          setCourses([]);
        }
      });
    return () => {
      alive = false;
    };
  }, [status, authFetch]);

  // 2) Recordings of the chosen class
  const hasCourses = (courses?.length ?? 0) > 0;
  useEffect(() => {
    if (status !== "in" || !hasCourses) return;
    let alive = true;
    authFetch(`/api/student/recordings?course=${selected}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) {
          setError(data.error ?? "Could not load recordings");
          setItems([]);
          return;
        }
        setError("");
        setItems(data.recordings ?? []);
        setNow(Date.now());
      })
      .catch(() => {
        if (alive) {
          setError("Network error. Check your connection.");
          setItems([]);
        }
      });
    return () => {
      alive = false;
    };
  }, [status, hasCourses, selected, authFetch]);

  // Recordings of the same session, first part first; newest session first
  const groups = useMemo(() => {
    const by = new Map<string, Item[]>();
    for (const r of items ?? []) {
      const list = by.get(r.room_name);
      if (list) list.push(r);
      else by.set(r.room_name, [r]);
    }
    return [...by.values()]
      .map((parts) => parts.sort((a, b) => a.part - b.part))
      .sort(
        (a, b) =>
          new Date(b[0].created_at).getTime() -
          new Date(a[0].created_at).getTime(),
      );
  }, [items]);

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/recording/${id}`,
      );
      setCopied(id);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  }

  if (status === "loading" || (status === "in" && courses === null)) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <p className="text-neutral-400">Loading…</p>
      </main>
    );
  }

  if (status !== "in") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
        <TeacherLogin
          title="My classes"
          onSignIn={account.signIn}
          onSignUp={account.signUp}
          onReset={account.sendReset}
        />
        <p className="max-w-sm text-center text-sm text-neutral-500">
          Use the same email your teacher added. First time? Choose &quot;Create
          an account&quot;, then confirm your email.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 pb-10 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My classes</h1>
          <p className="text-sm text-neutral-400">
            Recordings are kept for {RETENTION_DAYS} days, then deleted
            automatically.
          </p>
        </div>
        <button
          onClick={() => account.signOut()}
          className="flex items-center gap-2 rounded-full border border-neutral-700 px-3.5 py-2 text-sm hover:bg-neutral-800"
        >
          <LockIcon className="h-4 w-4" />
          Sign out
        </button>
      </header>

      {error && (
        <p className="rounded-2xl bg-red-950/50 p-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {!hasCourses ? (
        <div className="space-y-2 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 text-center">
          <p className="font-medium">You are not in any class yet</p>
          <p className="text-sm text-neutral-400">
            Ask your teacher to add <b>{account.email}</b> to your class, then
            refresh this page.
          </p>
        </div>
      ) : (
        <>
          {(courses?.length ?? 0) > 1 && (
            <select
              value={selected}
              onChange={(e) => {
                setItems(null);
                setSelected(e.target.value);
              }}
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
            >
              <option value="all">All my classes</option>
              {(courses ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          {items === null ? (
            <p className="py-8 text-center text-neutral-400">Loading…</p>
          ) : groups.length === 0 ? (
            <p className="py-8 text-center text-neutral-500">
              No recordings available right now.
            </p>
          ) : (
            <div className="space-y-6">
              {groups.map((parts) => {
                const multi = parts.length > 1;
                const first = parts[0];
                return (
                  <section key={first.room_name} className="space-y-3">
                    <h2 className="px-1 text-sm font-medium text-neutral-300">
                      {[
                        first.course_name,
                        fmtDay(first.created_at),
                        multi ? `${parts.length} parts` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </h2>
                    <ul className="space-y-3">
                      {parts.map((r) => {
                        const details = [
                          r.host_name,
                          fmtDuration(r.duration_seconds),
                          fmtSize(r.size_bytes),
                        ]
                          .filter(Boolean)
                          .join(" · ");
                        return (
                          <li
                            key={r.id}
                            className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate font-medium">
                                  {multi
                                    ? `Part ${r.part} · ${fmtTime(r.created_at)}`
                                    : `Recording · ${fmtTime(r.created_at)}`}
                                </p>
                                {details && (
                                  <p className="mt-0.5 text-sm text-neutral-400">
                                    {details}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0 rounded-full bg-neutral-800 px-2.5 py-1 text-xs text-neutral-300">
                                {timeLeft(r.expires_at, now)}
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <a
                                href={`/api/recording/${r.id}/download`}
                                className="flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500"
                              >
                                <DownloadIcon className="h-4 w-4" />
                                Download
                              </a>
                              <button
                                onClick={() => copy(r.id)}
                                className="flex items-center gap-2 rounded-full border border-neutral-700 px-4 py-2 text-sm hover:bg-neutral-800"
                              >
                                <CopyIcon className="h-4 w-4" />
                                {copied === r.id ? "Copied" : "Copy link"}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      <p className="text-center text-sm text-neutral-600">
        <Link href="/" className="underline hover:text-neutral-400">
          Teacher? Start a class
        </Link>
      </p>
    </main>
  );
}
