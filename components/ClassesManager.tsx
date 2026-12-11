"use client";

import { useEffect, useState } from "react";
import TeacherLogin from "@/components/TeacherLogin";
import { useTeacher } from "@/components/useTeacher";

type Cohort = {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  students: number;
  reps: number;
};
type Member = {
  email: string;
  full_name: string | null;
  role: "student" | "rep";
  can_start_class: boolean;
  can_record: boolean;
  joined_at: string | null;
};

const field =
  "w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600";
const card =
  "space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4";
const small =
  "rounded-xl border border-neutral-700 px-3 py-2 text-sm hover:bg-neutral-800 disabled:opacity-50";

function EditClass({
  cohort,
  busy,
  onSave,
  onToggleArchive,
  onDelete,
}: {
  cohort: Cohort;
  busy: boolean;
  onSave: (name: string, description: string) => void;
  onToggleArchive: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(cohort.name);
  const [description, setDescription] = useState(cohort.description ?? "");
  return (
    <div className={card}>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={60}
        aria-label="Class name"
        className={field}
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={200}
        placeholder="Description (optional)"
        aria-label="Description"
        className={field}
      />
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onSave(name, description)}
          disabled={busy || !name.trim()}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"
        >
          Save
        </button>
        <button onClick={onToggleArchive} disabled={busy} className={small}>
          {cohort.status === "active" ? "Archive" : "Restore"}
        </button>
        <button
          onClick={onDelete}
          disabled={busy}
          className="ml-auto rounded-xl border border-red-900/60 px-3 py-2 text-sm text-red-300 hover:bg-red-950/60 disabled:opacity-50"
        >
          Delete class
        </button>
      </div>
      {cohort.status === "archived" && (
        <p className="text-xs text-amber-300">
          Archived: it no longer appears when starting a class.
        </p>
      )}
    </div>
  );
}

export default function ClassesManager() {
  const teacher = useTeacher();
  const { status, authFetch } = teacher;

  const [cohorts, setCohorts] = useState<Cohort[] | null>(null);
  const [selected, setSelected] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [text, setText] = useState("");
  const [role, setRole] = useState<"student" | "rep">("student");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  // The list of classes
  useEffect(() => {
    if (status !== "in") return;
    let alive = true;
    authFetch("/api/cohorts")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) {
          setError(data.error ?? "Could not load classes");
          setCohorts([]);
          return;
        }
        const list: Cohort[] = data.cohorts ?? [];
        setCohorts(list);
        setSelected((cur) =>
          list.some((c) => c.id === cur) ? cur : (list[0]?.id ?? ""),
        );
      })
      .catch(() => {
        if (alive) {
          setError("Network error. Check your connection.");
          setCohorts([]);
        }
      });
    return () => {
      alive = false;
    };
  }, [status, authFetch, reload]);

  // The people in the selected class
  useEffect(() => {
    if (status !== "in" || !selected) return;
    let alive = true;
    authFetch(`/api/cohorts/${selected}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (alive && res.ok) setMembers(data.members ?? []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [status, selected, authFetch, reload]);

  async function send(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await authFetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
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

  const refresh = () => setReload((n) => n + 1);

  async function createClass() {
    if (!newName.trim()) return;
    const data = await send("/api/cohorts", "POST", {
      name: newName,
      description: newDesc,
    });
    if (data) {
      setNewName("");
      setNewDesc("");
      setMembers([]);
      setSelected(data.id);
      refresh();
    }
  }

  async function saveClass(name: string, description: string) {
    const data = await send(`/api/cohorts/${selected}`, "PATCH", {
      name,
      description,
    });
    if (data) {
      setNotice("Saved.");
      refresh();
    }
  }

  async function toggleArchive() {
    const current = cohorts?.find((c) => c.id === selected);
    if (!current) return;
    const data = await send(`/api/cohorts/${selected}`, "PATCH", {
      status: current.status === "active" ? "archived" : "active",
    });
    if (data) refresh();
  }

  async function deleteClass() {
    const current = cohorts?.find((c) => c.id === selected);
    if (!current) return;
    if (
      !window.confirm(
        `Delete "${current.name}"? Everyone is removed from it and students lose access to its recordings.`,
      )
    ) {
      return;
    }
    const data = await send(`/api/cohorts/${selected}`, "DELETE");
    if (data) {
      setMembers([]);
      refresh();
    }
  }

  async function addPeople() {
    if (!selected || !text.trim()) return;
    const data = await send(`/api/cohorts/${selected}/members`, "POST", {
      text,
      role,
    });
    if (data) {
      setText("");
      setNotice(
        `Added ${data.added} ${data.added === 1 ? "person" : "people"}.` +
          (data.invalid?.length
            ? ` Skipped (no valid email): ${data.invalid.join(" | ")}`
            : ""),
      );
      refresh();
    }
  }

  async function updateMember(email: string, patch: Record<string, unknown>) {
    const data = await send(`/api/cohorts/${selected}/members`, "PATCH", {
      email,
      ...patch,
    });
    if (data) refresh();
  }

  async function removeMember(email: string) {
    const data = await send(
      `/api/cohorts/${selected}/members?email=${encodeURIComponent(email)}`,
      "DELETE",
    );
    if (data) refresh();
  }

  if (status === "loading" || (status === "in" && cohorts === null)) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <p className="text-neutral-400">Loading…</p>
      </main>
    );
  }

  if (status !== "in") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4">
        <TeacherLogin
          title="Classes"
          onSignIn={teacher.signIn}
          onSignUp={teacher.signUp}
          onReset={teacher.sendReset}
        />
      </main>
    );
  }

  const current = cohorts?.find((c) => c.id === selected);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 p-4 pb-10 md:p-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Classes</h1>
        <p className="text-sm text-neutral-400">
          A class is a group of students (Uthman 1, Tajweed class…). Everyone in
          it sees all of that class&apos;s recordings, whatever the subject.
        </p>
      </header>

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

      <section className={card}>
        <h2 className="font-medium">New class</h2>
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={60}
          placeholder="e.g. Uthman 1"
          className={field}
        />
        <input
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          maxLength={200}
          placeholder="Description (optional)"
          className={field}
        />
        <button
          onClick={createClass}
          disabled={busy || !newName.trim()}
          className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium hover:bg-emerald-500 disabled:opacity-50"
        >
          Create class
        </button>
      </section>

      {cohorts && cohorts.length === 0 ? (
        <p className="text-center text-sm text-neutral-500">
          No classes yet. Create your first one above.
        </p>
      ) : (
        <>
          <select
            value={selected}
            onChange={(e) => {
              setMembers([]);
              setSelected(e.target.value);
            }}
            className={field}
          >
            {(cohorts ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.status === "archived" ? " (archived)" : ""} · {c.students}{" "}
                students, {c.reps} reps
              </option>
            ))}
          </select>

          {current && (
            <EditClass
              key={`${current.id}:${current.name}:${current.description}:${current.status}`}
              cohort={current}
              busy={busy}
              onSave={saveClass}
              onToggleArchive={toggleArchive}
              onDelete={deleteClass}
            />
          )}

          <section className={card}>
            <h2 className="font-medium">Add people</h2>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder={
                "One person per line:\nsalma@email.com, Salma Yusuf\nibrahim@email.com"
              }
              className={field}
            />
            <div className="flex gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "student" | "rep")}
                className="rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-3 text-base"
              >
                <option value="student">As students</option>
                <option value="rep">As class reps</option>
              </select>
              <button
                onClick={addPeople}
                disabled={busy || !text.trim()}
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-3 font-medium hover:bg-emerald-500 disabled:opacity-50"
              >
                Add to {current?.name ?? "class"}
              </button>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-medium text-neutral-300">
              {members.length} {members.length === 1 ? "person" : "people"} in{" "}
              {current?.name}
            </h2>
            <ul className="divide-y divide-neutral-800 rounded-2xl border border-neutral-800 bg-neutral-900/60">
              {members.map((m) => (
                <li key={m.email} className="space-y-2 px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {m.full_name || m.email}
                      </p>
                      {m.full_name && (
                        <p className="truncate text-neutral-400">{m.email}</p>
                      )}
                      <p className="text-xs text-neutral-500">
                        {m.joined_at ? "Has signed in" : "Not signed in yet"}
                      </p>
                    </div>
                    <select
                      value={m.role}
                      disabled={busy}
                      onChange={(e) =>
                        updateMember(m.email, { role: e.target.value })
                      }
                      className="shrink-0 rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1.5"
                    >
                      <option value="student">Student</option>
                      <option value="rep">Class rep</option>
                    </select>
                  </div>
                  {m.role === "rep" && (
                    <div className="flex flex-wrap gap-4 text-neutral-300">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={m.can_start_class}
                          disabled={busy}
                          onChange={(e) =>
                            updateMember(m.email, {
                              can_start_class: e.target.checked,
                            })
                          }
                        />
                        Can start classes
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={m.can_record}
                          disabled={busy}
                          onChange={(e) =>
                            updateMember(m.email, {
                              can_record: e.target.checked,
                            })
                          }
                        />
                        Can record
                      </label>
                    </div>
                  )}
                  <button
                    onClick={() => removeMember(m.email)}
                    disabled={busy}
                    className="text-red-300 underline hover:text-red-200 disabled:opacity-50"
                  >
                    Remove from class
                  </button>
                </li>
              ))}
              {members.length === 0 && (
                <li className="px-4 py-3 text-sm text-neutral-500">
                  Nobody yet.
                </li>
              )}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
