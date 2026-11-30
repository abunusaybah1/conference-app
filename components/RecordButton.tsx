"use client";

import { useState } from "react";
import { useIsRecording } from "@livekit/components-react";
import MenuRow from "@/components/room/MenuRow";
import { RecordIcon } from "@/components/room/icons";
import { RETENTION_DAYS } from "@/lib/retention";

// A row in the host's "Class controls" sheet: start or stop the recording.
export default function RecordButton({
  token,
  notify,
  onDone,
}: {
  token: string;
  notify: (message: string) => void;
  onDone: () => void;
}) {
  // True for everyone in the room while LiveKit is recording it, so this
  // survives a page reload.
  const recording = useIsRecording();
  const [busy, setBusy] = useState(false);

  async function call(path: string, done: string) {
    setBusy(true);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      notify(res.ok ? done : (data.error ?? `Request failed (${res.status})`));
    } catch {
      notify("Network error. Try again.");
    } finally {
      setBusy(false);
      onDone();
    }
  }

  return recording ? (
    <MenuRow
      tone="danger"
      icon={<RecordIcon className="h-5 w-5 animate-pulse text-red-400" />}
      title={busy ? "Stopping…" : "Stop recording"}
      hint="The recording is saved to the dashboard"
      disabled={busy}
      onClick={() => call("/api/recording/stop", "Recording stopped")}
    />
  ) : (
    <MenuRow
      icon={<RecordIcon className="h-5 w-5 text-red-400" />}
      title={busy ? "Starting…" : "Record audio"}
      hint={`Audio only · kept for ${RETENTION_DAYS} days`}
      disabled={busy}
      onClick={() => call("/api/recording/start", "Recording started")}
    />
  );
}
