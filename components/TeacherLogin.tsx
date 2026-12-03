"use client";

import { useState } from "react";
import { LockIcon } from "@/components/room/icons";

export default function TeacherLogin({
  title,
  onSignIn,
}: {
  title: string;
  onSignIn: (email: string, password: string) => Promise<string>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      setError(await onSignIn(email, password));
    } catch {
      setError("Network error. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="w-full max-w-sm space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (email && password && !busy) submit();
      }}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-800 text-neutral-300">
          <LockIcon />
        </span>
        <div>
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-sm text-neutral-400">Teacher sign in</p>
        </div>
      </div>
      <input
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
      />
      <input
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
      />
      <button
        type="submit"
        disabled={!email || !password || busy}
        className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium transition hover:bg-emerald-500 disabled:opacity-50"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
