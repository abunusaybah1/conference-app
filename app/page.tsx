"use client";

import Link from "next/link";
import { useState } from "react";
import { CopyIcon } from "@/components/room/icons";

export default function Home() {
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [links, setLinks] = useState<{ host: string; join: string } | null>(
    null,
  );

  async function create() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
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

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Start a live class
          </h1>
          <p className="text-sm text-neutral-400">
            Enter the teacher passcode to get a host link and a student link.
          </p>
        </div>

        <form
          className="space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (passcode && !loading) create();
          }}
        >
          <div className="space-y-2">
            <label htmlFor="pass" className="text-sm text-neutral-400">
              Teacher passcode
            </label>
            <input
              id="pass"
              type="password"
              autoComplete="current-password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !passcode}
            className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {loading ? "Creating…" : "Start class"}
          </button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </form>

        {links && (
          <div className="space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-5 text-sm">
            <div className="space-y-2">
              <p className="font-medium">Your host link</p>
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
          </div>
        )}

        <p className="text-center text-sm text-neutral-500">
          <Link href="/dashboard" className="underline hover:text-neutral-300">
            Open the recordings dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
