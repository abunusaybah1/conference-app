"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import TeacherLogin from "@/components/TeacherLogin";
import { useTeacher } from "@/components/useTeacher";
import { LockIcon, TrashIcon } from "@/components/room/icons";

type Course = { id: string; name: string; students: number };

const input =
  "w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600";

export default function StudentsManager() {
  const teacher = useTeacher();
  const { status, authFetch } = teacher;

  const [courses, setCourses] = useState<Course[] | null>(null);
  const [selected, setSelected] = useState("");
  const [students, setStudents] = useState<string[]>([]);
  const [emails, setEmails] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0); // bump to fetch again

  // The list of classes
  useEffect(() => {
    if (status !== "in") return;
    let alive = true;
    authFetch("/api/courses")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) {
          setError(data.error ?? "Could not load classes");
          setCourses([]);
          return;
        }
        const list: Course[] = data.courses ?? [];
        setCourses(list);
        setSelected((cur) =>
          list.some((c) => c.id === cur) ? cur : (list[0]?.id ?? ""),
        );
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
  }, [status, authFetch, reload]);

  // The students of the selected class
  useEffect(() => {
    if (status !== "in" || !selected) return;
    let alive = true;
    authFetch(`/api/courses/${selected}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (alive && res.ok) {
          setStudents(
            (data.students ?? []).map((s: { email: string }) => s.email),
          );
        }
      })
      .catch(() => {
        /* keep the list we have */
      });
    return () => {
      alive = false;
    };
  }, [status, selected, authFetch, reload]);

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await authFetch(url, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return null;
      }
      return data;
    } catch {
      setError("Network error. Check your connection.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function createCourse() {
    const name = newName.trim();
    if (!name) return;
    const data = await send("/api/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (data) {
      setNewName("");
      setStudents([]);
      setSelected(data.id);
      setReload((n) => n + 1);
    }
  }

  async function addStudents() {
    if (!selected || !emails.trim()) return;
    const data = await send(`/api/courses/${selected}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emails }),
    });
    if (data) {
      setEmails("");
      setNotice(
        `Added ${data.added} ${data.added === 1 ? "email" : "emails"}.` +
          (data.invalid?.length
            ? ` Skipped (not valid): ${data.invalid.join(", ")}`
            : ""),
      );
      setReload((n) => n + 1);
    }
  }

  async function removeStudent(email: string) {
    const data = await send(
      `/api/courses/${selected}?email=${encodeURIComponent(email)}`,
      { method: "DELETE" },
    );
    if (data) setReload((n) => n + 1);
  }

  async function deleteCourse() {
    const course = courses?.find((c) => c.id === selected);
    if (!course) return;
    if (
      !window.confirm(
        `Delete "${course.name}"? Its student list is removed and students lose access to its recordings.`,
      )
    ) {
      return;
    }
    const data = await send(`/api/courses/${selected}`, { method: "DELETE" });
    if (data) {
      setStudents([]);
      setReload((n) => n + 1);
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
          title="Students"
          onSignIn={teacher.signIn}
          onSignUp={teacher.signUp}
          onReset={teacher.sendReset}
        />
        <Link
          href="/"
          className="text-sm text-neutral-500 underline hover:text-neutral-300"
        >
          Back to start a class
        </Link>
      </main>
    );
  }

  const current = courses?.find((c) => c.id === selected);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 p-4 pb-10 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
          <p className="text-sm text-neutral-400">
            Add students&apos; emails to a class. They sign in on the student
            page and only see that class&apos;s recordings.
          </p>
        </div>
        <button
          onClick={() => teacher.signOut()}
          className="flex items-center gap-2 rounded-full border border-neutral-700 px-3.5 py-2 text-sm hover:bg-neutral-800"
        >
          <LockIcon className="h-4 w-4" />
          Sign out
        </button>
      </header>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/dashboard"
          className="rounded-full bg-neutral-900 px-3 py-1.5 text-neutral-300 hover:bg-neutral-800"
        >
          Recordings
        </Link>
        <Link
          href="/"
          className="rounded-full bg-neutral-900 px-3 py-1.5 text-neutral-300 hover:bg-neutral-800"
        >
          Start a class
        </Link>
      </div>

      {error && (
        <p className="rounded-2xl bg-red-950/50 p-3 text-sm text-red-300">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-2xl bg-emerald-950/50 p-3 text-sm text-emerald-300">
          {notice}
        </p>
      )}

      <section className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
        <h2 className="font-medium">New class</h2>
        <p className="text-sm text-neutral-400">
          Classes are also created automatically when you start a class with a
          name (Sarf, Nahw, Arabiyyah · Class 2…).
        </p>
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Sarf"
            className={input}
          />
          <button
            onClick={createCourse}
            disabled={busy || !newName.trim()}
            className="shrink-0 rounded-xl bg-emerald-600 px-4 font-medium hover:bg-emerald-500 disabled:opacity-50"
          >
            Create
          </button>
        </div>
      </section>

      {courses && courses.length === 0 ? (
        <p className="text-center text-sm text-neutral-500">
          No classes yet. Create one above, or start a class with a name.
        </p>
      ) : (
        <section className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
          <div className="flex items-center gap-2">
            <select
              value={selected}
              onChange={(e) => {
                setStudents([]);
                setSelected(e.target.value);
              }}
              className={input}
            >
              {(courses ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.students})
                </option>
              ))}
            </select>
            <button
              onClick={deleteCourse}
              disabled={busy || !current}
              aria-label="Delete class"
              className="shrink-0 rounded-xl border border-red-900/60 p-3 text-red-300 hover:bg-red-950/60 disabled:opacity-50"
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="emails">
              Add students
            </label>
            <textarea
              id="emails"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              rows={3}
              placeholder="Paste emails, separated by commas, spaces or new lines"
              className={input}
            />
            <button
              onClick={addStudents}
              disabled={busy || !emails.trim()}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium hover:bg-emerald-500 disabled:opacity-50"
            >
              Add to {current?.name ?? "class"}
            </button>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium text-neutral-300">
              {students.length} {students.length === 1 ? "student" : "students"}{" "}
              in {current?.name}
            </h3>
            <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
              {students.map((email) => (
                <li
                  key={email}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate">{email}</span>
                  <button
                    onClick={() => removeStudent(email)}
                    disabled={busy}
                    className="shrink-0 text-red-300 underline hover:text-red-200 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </li>
              ))}
              {students.length === 0 && (
                <li className="px-3 py-3 text-sm text-neutral-500">
                  No students yet.
                </li>
              )}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
