"use client";

import Link from "next/link";
import { useState } from "react";
import { useTeacher } from "@/components/useTeacher";

const MIN_PASSWORD = 8;

// The page the "reset your password" email opens. Supabase signs the person in
// for a moment when the link is opened, which is what lets them set a new one.
export default function ResetPassword() {
  const teacher = useTeacher();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit() {
    if (password.length < MIN_PASSWORD) {
      return setError(`Use at least ${MIN_PASSWORD} characters.`);
    }
    if (password !== confirm)
      return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const message = await teacher.updatePassword(password);
      if (message) setError(message);
      else setDone(true);
    } catch {
      setError("Network error. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const card =
    "w-full max-w-sm space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6";

  let body;
  if (teacher.status === "loading") {
    body = <p className="text-center text-neutral-400">Loading…</p>;
  } else if (teacher.status === "error") {
    body = <p className="text-sm text-red-400">{teacher.error}</p>;
  } else if (done) {
    body = (
      <>
        <h1 className="text-lg font-semibold">Password updated</h1>
        <p className="text-sm text-neutral-400">
          You can use your new password from now on.
        </p>
        <Link
          href="/"
          className="block rounded-xl bg-emerald-600 px-4 py-3 text-center font-medium hover:bg-emerald-500"
        >
          Continue
        </Link>
      </>
    );
  } else if (teacher.status === "out") {
    body = (
      <>
        <h1 className="text-lg font-semibold">This link has expired</h1>
        <p className="text-sm text-neutral-400">
          Open the sign-in page and choose “Forgot password?” to get a new link.
        </p>
        <Link
          href="/"
          className="block rounded-xl border border-neutral-700 px-4 py-3 text-center hover:bg-neutral-800"
        >
          Go to sign in
        </Link>
      </>
    );
  } else {
    body = (
      <>
        <h1 className="text-lg font-semibold">Choose a new password</h1>
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={`New password (at least ${MIN_PASSWORD} characters)`}
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
        />
        <input
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Type it again"
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
        />
        <button
          type="submit"
          disabled={!password || !confirm || busy}
          className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium transition hover:bg-emerald-500 disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save new password"}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form
        className={card}
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit();
        }}
      >
        {body}
      </form>
    </main>
  );
}
