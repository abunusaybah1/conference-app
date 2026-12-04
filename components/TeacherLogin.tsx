"use client";

import { useState } from "react";
import { LockIcon } from "@/components/room/icons";

type Mode = "signin" | "signup" | "forgot";

const MIN_PASSWORD = 8;

const SUBTITLE: Record<Mode, string> = {
  signin: "Sign in to your account",
  signup: "Create your account",
  forgot: "Reset your password",
};

export default function TeacherLogin({
  title,
  onSignIn,
  onSignUp,
  onReset,
}: {
  title: string;
  onSignIn: (email: string, password: string) => Promise<string>;
  onSignUp: (
    email: string,
    password: string,
  ) => Promise<{ error: string; notice: string }>;
  onReset: (email: string) => Promise<string>;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function switchTo(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function submit() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signin") {
        setError(await onSignIn(email, password));
      } else if (mode === "signup") {
        if (password.length < MIN_PASSWORD) {
          setError(`Use at least ${MIN_PASSWORD} characters for the password.`);
          return;
        }
        const result = await onSignUp(email, password);
        setError(result.error);
        setNotice(result.notice);
        if (result.notice) {
          setPassword("");
          setMode("signin");
        }
      } else {
        const message = await onReset(email);
        if (message) setError(message);
        else
          setNotice(
            "If that email has an account, we have sent a link to reset the password.",
          );
      }
    } catch {
      setError("Network error. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const needsPassword = mode !== "forgot";
  const label =
    mode === "signin"
      ? busy
        ? "Signing in…"
        : "Sign in"
      : mode === "signup"
        ? busy
          ? "Creating…"
          : "Create account"
        : busy
          ? "Sending…"
          : "Send reset link";

  const linkStyle = "text-neutral-400 underline hover:text-neutral-200";

  return (
    <form
      className="w-full max-w-sm space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (email && (!needsPassword || password) && !busy) submit();
      }}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-800 text-neutral-300">
          <LockIcon />
        </span>
        <div>
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-sm text-neutral-400">{SUBTITLE[mode]}</p>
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
      {needsPassword && (
        <input
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={
            mode === "signup"
              ? `Password (at least ${MIN_PASSWORD} characters)`
              : "Password"
          }
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
        />
      )}

      <button
        type="submit"
        disabled={!email || (needsPassword && !password) || busy}
        className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium transition hover:bg-emerald-500 disabled:opacity-50"
      >
        {label}
      </button>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {notice && <p className="text-sm text-emerald-300">{notice}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {mode === "signin" && (
          <>
            <button
              type="button"
              className={linkStyle}
              onClick={() => switchTo("forgot")}
            >
              Forgot password?
            </button>
            <button
              type="button"
              className={linkStyle}
              onClick={() => switchTo("signup")}
            >
              Create an account
            </button>
          </>
        )}
        {mode === "signup" && (
          <button
            type="button"
            className={linkStyle}
            onClick={() => switchTo("signin")}
          >
            Already have an account? Sign in
          </button>
        )}
        {mode === "forgot" && (
          <button
            type="button"
            className={linkStyle}
            onClick={() => switchTo("signin")}
          >
            Back to sign in
          </button>
        )}
      </div>
    </form>
  );
}
