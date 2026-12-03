"use client";

import { useEffect, useState } from "react";
import { useRoomContext } from "@livekit/components-react";
import { Track } from "livekit-client";

// Phones pause web calls when the screen turns off. While you are in class:
// 1) ask the browser to keep the screen on (Screen Wake Lock), and
// 2) when you come back to the page, restart the sound and the microphone if
//    the phone stopped them.
// Returns true while the screen is being kept on.
export function useKeepAwake(): boolean {
  const room = useRoomContext();
  const [awake, setAwake] = useState(false);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    async function acquire() {
      if (
        !("wakeLock" in navigator) ||
        document.visibilityState !== "visible"
      ) {
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        lock = sentinel;
        setAwake(true);
        sentinel.addEventListener("release", () => setAwake(false));
      } catch {
        setAwake(false); // not allowed (e.g. battery saver)
      }
    }

    async function onVisible() {
      if (document.visibilityState !== "visible") return;
      acquire(); // the browser drops the lock whenever the page is hidden
      room.startAudio().catch(() => {});
      const track = room.localParticipant.getTrackPublication(
        Track.Source.Microphone,
      )?.audioTrack;
      if (track && track.mediaStreamTrack.readyState === "ended") {
        track.restartTrack().catch(() => {});
      }
    }

    const first = setTimeout(acquire, 0);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [room]);

  return awake;
}
