"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import TeacherLogin from "@/components/TeacherLogin";
import { useTeacher } from "@/components/useTeacher";
import { RETENTION_DAYS } from "@/lib/retention";
import {
  CopyIcon,
  DownloadIcon,
  LockIcon,
  RefreshIcon,
  TrashIcon,
} from "@/components/room/icons";

type Item = {
  id: string;
  room_name: string;
  part: number;
  status: "recording" | "ready" | "failed";
  created_at: string;
  host_name: string | null;
  duration_seconds: number | null;
  size_bytes: number | null;
  expires_at: string | null;
  class_title: string | null;
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

function fmtSize(bytes: number | null) {
  if (!bytes) return "";
  return bytes >= 1_048_576
    ? `${(bytes / 1_048_576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function fmtDuration(seconds: number | null) {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.max(1, Math.round((seconds % 3600) / 60));
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

function timeLeft(expires: string | null, now: number) {
  if (!expires) return { text: "", soon: false };
  const ms = new Date(expires).getTime() - now;
  if (ms <= 0) return { text: "Deleting soon", soon: true };
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(hours / 24);
  return {
    text:
      days >= 1 ? `Deletes in ${days}d ${hours % 24}h` : `Deletes in ${hours}h`,
    soon: days < 1,
  };
}

export default function Dashboard() {
  const teacher = useTeacher();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const { status, authFetch } = teacher;

  const load = useCallback(
    async (silent: boolean) => {
      if (!silent) setLoading(true);
      try {
        const res = await authFetch("/api/dashboard/recordings");
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) {
          setError("Your session expired. Please sign in again.");
          setItems([]);
          return;
        }
        if (!res.ok) {
          setError(data.error ?? "Could not load recordings");
          return;
        }
        setError("");
        setItems(data.recordings ?? []);
        setNow(Date.now());
      } catch {
        setError("Network error. Check your connection.");
      } finally {
        setLoading(false);
      }
    },
    [authFetch],
  );

  // Load when signed in, then refresh every 20 seconds (keeps countdowns and
  // "recording…" rows up to date)
  useEffect(() => {
    if (status !== "in") return;
    const first = setTimeout(() => load(false), 0);
    const poll = setInterval(() => load(true), 20_000);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
    };
  }, [status, load]);

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/recording/${id}`,
      );
      setCopied(id);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      // clipboard blocked: Download still works
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this recording now? This cannot be undone.")) {
      return;
    }
    setBusyId(id);
    try {
      const res = await authFetch(`/api/dashboard/recordings/${id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Could not delete");
      else setItems((cur) => cur?.filter((r) => r.id !== id) ?? cur);
    } catch {
      setError("Network error. Check your connection.");
    } finally {
      setBusyId("");
    }
  }

  // Group recordings of the same class: newest class first, parts ascending
  const groups = useMemo(() => {
    const byRoom = new Map<string, Item[]>();
    for (const r of items ?? []) {
      const list = byRoom.get(r.room_name);
      if (list) list.push(r);
      else byRoom.set(r.room_name, [r]);
    }
    return [...byRoom.entries()]
      .map(([room, parts]) => {
        parts.sort((a, b) => a.part - b.part);
        const newest = Math.max(
          ...parts.map((p) => new Date(p.created_at).getTime()),
        );
        return { room, parts, newest, title: parts[0].class_title };
      })
      .sort((a, b) => b.newest - a.newest);
  }, [items]);

  if (status === "loading") {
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
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
        <TeacherLogin
          title="Recordings"
          onSignIn={teacher.signIn}
          onSignUp={teacher.signUp}
          onReset={teacher.sendReset}
        />{" "}
        <Link
          href="/"
          className="text-sm text-neutral-500 underline hover:text-neutral-300"
        >
          Back to start a class
        </Link>
      </main>
    );
  }

  const ready = (items ?? []).filter((r) => r.status === "ready");
  const totalBytes = ready.reduce((sum, r) => sum + (r.size_bytes ?? 0), 0);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 pb-10 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Recordings</h1>
          <p className="text-sm text-neutral-400">
            Your audio recordings are kept for {RETENTION_DAYS} days, then
            deleted automatically.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => load(false)}
            disabled={loading}
            className="flex items-center gap-2 rounded-full border border-neutral-700 px-3.5 py-2 text-sm hover:bg-neutral-800 disabled:opacity-50"
          >
            <RefreshIcon
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <button
            onClick={() => teacher.signOut()}
            className="flex items-center gap-2 rounded-full border border-neutral-700 px-3.5 py-2 text-sm hover:bg-neutral-800"
          >
            <LockIcon className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-neutral-900 px-3 py-1.5 text-neutral-300">
          {ready.length} {ready.length === 1 ? "recording" : "recordings"}
        </span>
        <span className="rounded-full bg-neutral-900 px-3 py-1.5 text-neutral-300">
          {fmtSize(totalBytes) || "0 MB"} stored
        </span>
        <Link
          href="/"
          className="rounded-full bg-neutral-900 px-3 py-1.5 text-neutral-300 hover:bg-neutral-800"
        >
          Start a class
        </Link>
        <Link
          href="/students"
          className="rounded-full bg-neutral-900 px-3 py-1.5 text-neutral-300 hover:bg-neutral-800"
        >
          Students
        </Link>
      </div>

      {error && (
        <p className="rounded-2xl bg-red-950/50 p-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {items === null ? (
        <p className="py-10 text-center text-neutral-400">
          Loading recordings…
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-800 p-10 text-center">
          <p className="font-medium">No recordings yet</p>
          <p className="mt-1 text-sm text-neutral-400">
            In a live class, open “More” and choose “Record audio”. It will show
            up here when the class ends.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => {
            const multi = g.parts.length > 1;
            return (
              <section key={g.room} className="space-y-3">
                {(multi || g.title) && (
                  <h2 className="px-1 text-sm font-medium text-neutral-300">
                    {[
                      g.title,
                      fmtDay(g.parts[0].created_at),
                      multi ? `${g.parts.length} parts` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </h2>
                )}
                <ul className="space-y-3">
                  {g.parts.map((r) => {
                    const left = timeLeft(r.expires_at, now);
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
                                : fmtDate(r.created_at)}
                            </p>
                            {details && (
                              <p className="mt-0.5 text-sm text-neutral-400">
                                {details}
                              </p>
                            )}
                          </div>
                          {r.status === "ready" && (
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${
                                left.soon
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-neutral-800 text-neutral-300"
                              }`}
                            >
                              {left.text}
                            </span>
                          )}
                          {r.status === "recording" && (
                            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1 text-xs text-red-300">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                              Recording…
                            </span>
                          )}
                          {r.status === "failed" && (
                            <span className="shrink-0 rounded-full bg-red-500/15 px-2.5 py-1 text-xs text-red-300">
                              Failed
                            </span>
                          )}
                        </div>

                        {r.status !== "recording" && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {r.status === "ready" && (
                              <>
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
                              </>
                            )}
                            <button
                              onClick={() => remove(r.id)}
                              disabled={busyId === r.id}
                              className="ml-auto flex items-center gap-2 rounded-full border border-red-900/60 px-4 py-2 text-sm text-red-300 hover:bg-red-950/60 disabled:opacity-50"
                            >
                              <TrashIcon className="h-4 w-4" />
                              {busyId === r.id ? "Deleting…" : "Delete"}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
