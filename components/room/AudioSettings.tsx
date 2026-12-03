"use client";

import { useState } from "react";
import { useMediaDeviceSelect } from "@livekit/components-react";
import Sheet from "./Sheet";

const BLUETOOTH = /bluetooth|airpod|buds|headset|hands-?free/i;

function DeviceList({
  kind,
  fallback,
}: {
  kind: "audioinput" | "audiooutput";
  fallback: string;
}) {
  // requestPermissions: false so listeners are not asked for the microphone
  const { devices, activeDeviceId, setActiveMediaDevice } =
    useMediaDeviceSelect({ kind, requestPermissions: false });
  const [msg, setMsg] = useState("");

  async function pick(id: string) {
    try {
      await setActiveMediaDevice(id);
      setMsg("");
    } catch {
      setMsg("Could not switch to that device.");
    }
  }

  const active = devices.find((d) => d.deviceId === activeDeviceId);
  const btWarn =
    kind === "audioinput" && !!active?.label && BLUETOOTH.test(active.label);

  if (devices.length === 0) {
    return (
      <p className="text-xs text-neutral-400">
        No devices found yet. They appear after you allow the microphone.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <ul className="space-y-1.5">
        {devices.map((d, i) => (
          <li key={d.deviceId}>
            <button
              onClick={() => pick(d.deviceId)}
              className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                activeDeviceId === d.deviceId
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-neutral-800 hover:bg-neutral-800"
              }`}
            >
              {d.label || `${fallback} ${i + 1}`}
            </button>
          </li>
        ))}
      </ul>
      {btWarn && (
        <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-200">
          This looks like a Bluetooth headset. Bluetooth microphones sound quiet
          and muffled. For clearer audio, choose the built-in microphone or use
          a wired headset.
        </p>
      )}
      {msg && <p className="text-xs text-red-400">{msg}</p>}
    </div>
  );
}

export default function AudioSettings({
  volume,
  muted,
  onVolume,
  onMuted,
  showDataSaver,
  dataSaver,
  onDataSaver,
  awake,
  onClose,
}: {
  volume: number;
  muted: boolean;
  onVolume: (v: number) => void;
  onMuted: (m: boolean) => void;
  showDataSaver: boolean;
  dataSaver: boolean;
  onDataSaver: (v: boolean) => void;
  awake: boolean;
  onClose: () => void;
}) {
  const canPickOutput =
    typeof HTMLMediaElement !== "undefined" &&
    "setSinkId" in HTMLMediaElement.prototype;

  return (
    <Sheet title="Audio" onClose={onClose}>
      <div className="space-y-6 text-sm">
        <section className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-neutral-500">
            Microphone
          </h3>
          <DeviceList kind="audioinput" fallback="Microphone" />
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wide text-neutral-500">
            What you hear
          </h3>
          <button
            onClick={() => onMuted(!muted)}
            className={`w-full rounded-xl px-3 py-2.5 font-medium transition ${
              muted
                ? "bg-red-900/50 text-red-200"
                : "bg-neutral-800 hover:bg-neutral-700"
            }`}
          >
            {muted ? "Speaker muted · tap to unmute" : "Mute speaker"}
          </button>
          <div>
            <label htmlFor="vol" className="text-xs text-neutral-400">
              Volume
            </label>
            <input
              id="vol"
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              disabled={muted}
              onChange={(e) => onVolume(Number(e.target.value) / 100)}
              className="w-full accent-emerald-500"
            />
          </div>
          {canPickOutput ? (
            <DeviceList kind="audiooutput" fallback="Speaker" />
          ) : (
            <p className="text-xs text-neutral-400">
              Your browser doesn&apos;t let websites choose where sound plays.
              Use your phone&apos;s volume buttons, or connect headphones.
            </p>
          )}
        </section>

        <section className="space-y-2 rounded-xl bg-neutral-950 p-3 text-xs text-neutral-400">
          <p>
            {awake
              ? "Your screen stays on while you are in class, so the call keeps working."
              : "Your browser can't keep the screen on. If the screen turns off, the call may pause."}
          </p>
          <p>
            Two devices in the same room? Wear headphones on one of them, or the
            sound will squeal.
          </p>
        </section>

        {showDataSaver && (
          <section>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 px-3 py-3">
              <span>
                <span className="block font-medium">Save data</span>
                <span className="block text-xs text-neutral-400">
                  Audio only, video is turned off for you
                </span>
              </span>
              <input
                type="checkbox"
                checked={dataSaver}
                onChange={(e) => onDataSaver(e.target.checked)}
                className="h-5 w-5 accent-emerald-500"
              />
            </label>
          </section>
        )}
      </div>
    </Sheet>
  );
}
