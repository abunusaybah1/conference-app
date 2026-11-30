"use client";

import "@livekit/components-styles";
import { useEffect, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  GridLayout,
  ParticipantTile,
  Chat,
  useTracks,
  useParticipants,
  useLocalParticipant,
  useLocalParticipantPermissions,
  useRoomContext,
  useIsRecording,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import {
  RoomEvent,
  ScreenSharePresets,
  Track,
  VideoPresets,
  type Participant,
  type RoomOptions,
} from "livekit-client";
import AudioSettings from "@/components/room/AudioSettings";
import {
  CloseIcon,
  HandIcon,
  MicIcon as MicOnIcon,
  MicOffIcon,
  UsersIcon,
} from "@/components/room/icons";
import {
  ControlDock,
  HostMenu,
  TopBar,
  type Panel,
} from "@/components/room/RoomChrome";
import RecordingLinks from "@/components/RecordingLinks";

type Action =
  | "mute"
  | "muteAll"
  | "blockMic"
  | "unblockMic"
  | "allowVideo"
  | "removeVideo"
  | "lowerHand"
  | "remove"
  | "end";

const MAX_PRESENTERS = 10;
const SOURCE_CAMERA = 1; // LiveKit TrackSource.CAMERA

// One setting for everyone, tuned for clear speech: echo cancellation and
// automatic volume boost on, mono capture, and 48 kbps. Noise suppression stays
// off because it can cut long sounds such as recitation. Audio is only sent
// while a mic is on.
const ROOM_OPTIONS: RoomOptions = {
  adaptiveStream: true, // only download video at the size it is shown
  dynacast: true, // publisher stops sending video nobody is watching
  audioCaptureDefaults: {
    echoCancellation: true,
    noiseSuppression: false,
    autoGainControl: true,
    channelCount: 1,
  },
  videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
  publishDefaults: {
    dtx: false,
    red: false,
    audioPreset: { maxBitrate: 48_000 },
    simulcast: true,
    videoEncoding: VideoPresets.h360.encoding,
    screenShareEncoding: ScreenSharePresets.h720fps5.encoding,
  },
};

/* ---------------- saved session (survives a page reload) ---------------- */

type Saved = { token: string; name: string; isHost: boolean };
const sessionKey = (room: string) => `lk-session:${room}`;

function tokenStillValid(token: string) {
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    return (
      typeof payload.exp === "number" &&
      payload.exp * 1000 > Date.now() + 60_000
    );
  } catch {
    return false;
  }
}

// Reads the saved session once, in the browser. This component is never
// rendered on the server (see RoomShell), so reading storage here is safe.
function readSaved(room: string): Saved | null {
  try {
    const raw = sessionStorage.getItem(sessionKey(room));
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    if (saved.token && tokenStillValid(saved.token)) return saved;
    sessionStorage.removeItem(sessionKey(room));
  } catch {
    // storage unavailable (private mode): just show the join screen
  }
  return null;
}

function readName(): string {
  try {
    return localStorage.getItem("lk-name") ?? "";
  } catch {
    return "";
  }
}

type Props = { room: string; hostKey: string };

export default function RoomClient({ room, hostKey }: Props) {
  // On load / refresh: reconnect automatically if this tab already joined
  const [saved] = useState(() => readSaved(room));
  const [name, setName] = useState(() => saved?.name ?? readName());
  const [token, setToken] = useState(saved?.token ?? "");
  const [isHost, setIsHost] = useState(saved?.isHost ?? false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [left, setLeft] = useState(false);

  async function join() {
    setJoining(true);
    setError("");
    const res = await fetch("/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room, name, hostKey }),
    });
    const data = await res.json().catch(() => ({}));
    setJoining(false);
    if (!res.ok) return setError(data.error ?? "Could not join");

    try {
      const saved: Saved = {
        token: data.token,
        name: name.trim(),
        isHost: data.isHost,
      };
      sessionStorage.setItem(sessionKey(room), JSON.stringify(saved));
      localStorage.setItem("lk-name", name.trim());
    } catch {
      // ignore
    }
    setToken(data.token);
    setIsHost(data.isHost);
  }

  function handleDisconnected() {
    try {
      sessionStorage.removeItem(sessionKey(room));
    } catch {
      // ignore
    }
    setLeft(true);
  }

  // The token is kept in state on purpose: it lets the "class ended" screen
  // ask for this class's recording. It is cleared when joining again.
  function joinAgain() {
    setLeft(false);
    setToken("");
    setIsHost(false);
  }

  if (left) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 p-4 text-center">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold">You left the class</h1>
          <p className="text-sm text-neutral-400">
            Or the teacher has ended it.
          </p>
        </div>
        {token && <RecordingLinks token={token} isHost={isHost} />}
        <button
          onClick={joinAgain}
          className="rounded-xl bg-emerald-600 px-5 py-3 font-medium transition hover:bg-emerald-500"
        >
          Join again
        </button>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-5 rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {hostKey ? "Start class" : "Join class"}
            </h1>
            <p className="text-sm text-neutral-400">
              {hostKey
                ? "Your mic starts on. You can turn your camera on at any time."
                : "You join muted. Tap the mic whenever you want to speak."}
            </p>
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim() && !joining) join();
            }}
            placeholder="Your name"
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base outline-none focus:border-emerald-600"
          />
          <button
            onClick={join}
            disabled={!name.trim() || joining}
            className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {joining ? "Connecting…" : "Continue"}
          </button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      </main>
    );
  }

  return (
    <LiveKitRoom
      data-lk-theme="default"
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      token={token}
      connect
      audio={isHost} // students join muted and unmute when they want to talk
      video={false} // anyone allowed can turn the camera on later
      options={ROOM_OPTIONS}
      onDisconnected={handleDisconnected}
      className="!h-dvh flex flex-col bg-neutral-950"
    >
      <Classroom room={room} token={token} isHost={isHost} />
    </LiveKitRoom>
  );
}

/* ---------------- helpers ---------------- */

// Re-render when people join/leave, change permissions, names or attributes
function useRoomRerender() {
  const room = useRoomContext();
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    room.on(RoomEvent.ParticipantConnected, bump);
    room.on(RoomEvent.ParticipantDisconnected, bump);
    room.on(RoomEvent.ParticipantPermissionsChanged, bump);
    room.on(RoomEvent.ParticipantNameChanged, bump);
    room.on(RoomEvent.ParticipantAttributesChanged, bump);
    room.on(RoomEvent.TrackMuted, bump);
    room.on(RoomEvent.TrackUnmuted, bump);
    return () => {
      room.off(RoomEvent.ParticipantConnected, bump);
      room.off(RoomEvent.ParticipantDisconnected, bump);
      room.off(RoomEvent.ParticipantPermissionsChanged, bump);
      room.off(RoomEvent.ParticipantNameChanged, bump);
      room.off(RoomEvent.ParticipantAttributesChanged, bump);
      room.off(RoomEvent.TrackMuted, bump);
      room.off(RoomEvent.TrackUnmuted, bump);
    };
  }, [room]);
}

function useElapsed() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

// May use the microphone
const canTalk = (p: Participant) => Boolean(p.permissions?.canPublish);
// May use camera / screen share (host or "Allow video")
const canPresent = (p: Participant) =>
  Boolean(
    p.permissions?.canPublish &&
    (p.permissions.canPublishSources.length === 0 ||
      p.permissions.canPublishSources.includes(SOURCE_CAMERA)),
  );
const handRaised = (p: Participant) => p.attributes?.hand === "1";

/* ---------------- classroom ---------------- */

function Classroom({
  room,
  token,
  isHost,
}: {
  room: string;
  token: string;
  isHost: boolean;
}) {
  useRoomRerender();

  const elapsed = useElapsed();
  const { localParticipant } = useLocalParticipant();
  const permissions = useLocalParticipantPermissions();
  const participants = useParticipants();
  const isRecording = useIsRecording();

  // Side panel on desktop; closed by default on phones (it opens as a sheet)
  const [panel, setPanel] = useState<Panel>(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(min-width: 768px)").matches
      ? "chat"
      : null,
  );
  const [notice, setNotice] = useState("");
  const [sheet, setSheet] = useState<"audio" | "host" | null>(null);
  const [volume, setVolume] = useState(1);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [dataSaver, setDataSaver] = useState(
    () =>
      typeof navigator !== "undefined" &&
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData === true,
  );

  const iCanPresent = canPresent(localParticipant);
  const micBlocked =
    !isHost && permissions !== undefined && !permissions.canPublish;
  const handUp = handRaised(localParticipant);
  const presenters = participants.filter(canPresent);
  const hands = participants.filter((p) => !canPresent(p) && handRaised(p));
  const speakingNow = participants.filter((p) => p.isSpeaking);

  // Only presenters get a tile. Cameras are listed without placeholders (cheap
  // even with thousands of people); a presenter whose camera is off gets a
  // placeholder tile built here.
  const liveTracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: false },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ]).filter((t) => canPresent(t.participant));
  const hasCamera = new Set(
    liveTracks
      .filter((t) => t.source === Track.Source.Camera)
      .map((t) => t.participant.identity),
  );
  const stageTracks: TrackReferenceOrPlaceholder[] = [
    ...liveTracks,
    ...presenters
      .filter((p) => !hasCamera.has(p.identity))
      .map((p) => ({ participant: p, source: Track.Source.Camera })),
  ];
  const videoLive = liveTracks.some(
    (t) => t.publication && !t.publication.isMuted,
  );
  // Plain avatars unless someone's video or screen is actually on
  const audioOnlyView = !videoLive || (dataSaver && !iCanPresent);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 4000);
  }

  async function manage(action: Action, identity?: string) {
    const res = await fetch("/api/rooms/manage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, identity }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      flash(data.error ?? "That didn't work");
    }
  }

  async function toggleHand() {
    await localParticipant.setAttributes({ hand: handUp ? "" : "1" });
  }

  async function copyStudentLink() {
    await navigator.clipboard.writeText(
      `${window.location.origin}/room/${room}`,
    );
    flash("Student link copied");
  }

  function endClass() {
    if (window.confirm("End the class for everyone?")) manage("end");
  }

  const togglePanel = (p: "chat" | "people") =>
    setPanel((cur) => (cur === p ? null : p));

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-neutral-950">
      {/* Plays everyone's audio. Volume 0 = speaker muted for me only. */}
      <RoomAudioRenderer volume={speakerMuted ? 0 : volume} />

      <TopBar
        roleLabel={
          isHost
            ? "You are the host"
            : iCanPresent
              ? "You are presenting"
              : "Live class"
        }
        videoLive={videoLive}
        elapsed={elapsed}
        isRecording={isRecording}
        panel={panel}
        onPanel={togglePanel}
        peopleCount={participants.length}
        handsCount={isHost ? hands.length : 0}
      />

      {/* Floating messages */}
      <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex flex-col items-center gap-2 px-3">
        <StartAudio
          label="Tap to enable sound"
          className="pointer-events-auto rounded-full bg-emerald-600 px-4 py-2 text-sm font-medium shadow-lg"
        />
        {(micBlocked || notice) && (
          <div
            role="status"
            className="max-w-full rounded-full border border-neutral-700 bg-neutral-800/95 px-4 py-2 text-sm shadow-lg"
          >
            {micBlocked ? "The host has turned off your microphone." : notice}
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-2 md:p-3">
          <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-neutral-900/40">
            {presenters.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-800 text-neutral-400">
                  <UsersIcon className="h-6 w-6" />
                </span>
                <p className="font-medium">Waiting for the teacher to start…</p>
                <p className="text-sm text-neutral-500">
                  You will hear them as soon as they begin.
                </p>
              </div>
            ) : audioOnlyView ? (
              <AudioStage presenters={presenters} total={participants.length} />
            ) : (
              <GridLayout tracks={stageTracks} style={{ height: "100%" }}>
                <ParticipantTile />
              </GridLayout>
            )}
          </div>

          <div className="flex h-9 items-center gap-2 overflow-hidden px-2 text-sm text-neutral-400">
            {speakingNow.length > 0 ? (
              <>
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                <span className="truncate">
                  Speaking:{" "}
                  {speakingNow
                    .slice(0, 4)
                    .map((p) => p.name || "Someone")
                    .join(", ")}
                  {speakingNow.length > 4 ? ` +${speakingNow.length - 4}` : ""}
                </span>
              </>
            ) : (
              <span>Nobody is speaking</span>
            )}
          </div>
        </div>

        {panel && (
          <button
            aria-label="Close panel"
            onClick={() => setPanel(null)}
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
          />
        )}

        {/* Always mounted so chat history is kept when the panel is closed.
            Bottom sheet on phones, side panel from md up. */}
        <aside
          className={`${
            panel ? "flex" : "hidden"
          } fixed inset-x-0 bottom-0 z-40 h-[75dvh] flex-col rounded-t-3xl border-t border-neutral-800 bg-neutral-900 pb-[env(safe-area-inset-bottom)] shadow-2xl md:static md:z-auto md:h-auto md:w-80 md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:bg-neutral-950 md:pb-0 md:shadow-none lg:w-96`}
        >
          <div className="flex items-center gap-1 border-b border-neutral-800 p-2">
            <PanelTab
              active={panel === "chat"}
              onClick={() => setPanel("chat")}
            >
              Chat
            </PanelTab>
            <PanelTab
              active={panel === "people"}
              onClick={() => setPanel("people")}
            >
              People
              <span className="ml-1.5 rounded-full bg-neutral-800 px-1.5 text-xs">
                {participants.length}
              </span>
            </PanelTab>
            <button
              onClick={() => setPanel(null)}
              aria-label="Close"
              className="ml-auto rounded-full p-2 text-neutral-400 hover:bg-neutral-800"
            >
              <CloseIcon />
            </button>
          </div>

          <div className={panel === "chat" ? "min-h-0 flex-1" : "hidden"}>
            <Chat style={{ height: "100%" }} />
          </div>

          {panel === "people" && (
            <PeoplePanel
              isHost={isHost}
              participants={participants}
              onAction={manage}
            />
          )}
        </aside>
      </div>

      <ControlDock
        isHost={isHost}
        iCanPresent={iCanPresent}
        micBlocked={micBlocked}
        handUp={handUp}
        onToggleHand={toggleHand}
        onAudio={() => setSheet("audio")}
        onMore={() => setSheet("host")}
        notify={flash}
      />

      {sheet === "audio" && (
        <AudioSettings
          volume={volume}
          muted={speakerMuted}
          onVolume={setVolume}
          onMuted={setSpeakerMuted}
          showDataSaver={!iCanPresent}
          dataSaver={dataSaver}
          onDataSaver={setDataSaver}
          onClose={() => setSheet(null)}
        />
      )}

      {sheet === "host" && (
        <HostMenu
          token={token}
          notify={flash}
          onMuteAll={() => manage("muteAll")}
          onCopyLink={copyStudentLink}
          onEnd={endClass}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}

function PanelTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center rounded-full px-3.5 py-2 text-sm font-medium transition ${
        active
          ? "bg-neutral-800 text-white"
          : "text-neutral-400 hover:text-neutral-200"
      }`}
    >
      {children}
    </button>
  );
}

/* ---------------- audio-only stage ---------------- */

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

function AudioStage({
  presenters,
  total,
}: {
  presenters: Participant[];
  total: number;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 overflow-y-auto px-4 py-6 text-center">
      <div className="flex flex-wrap justify-center gap-5">
        {presenters.map((p) => (
          <div
            key={p.identity}
            className="flex w-24 flex-col items-center gap-2"
          >
            <div
              className={`flex h-20 w-20 items-center justify-center rounded-full bg-neutral-800 text-2xl font-semibold ring-4 transition md:h-24 md:w-24 ${
                p.isSpeaking ? "ring-emerald-500" : "ring-neutral-800"
              }`}
            >
              {initials(p.name || "")}
            </div>
            <span className="w-full truncate text-sm text-neutral-300">
              {p.name || "Speaker"}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm text-neutral-500">
        {total} {total === 1 ? "person" : "people"} in class
      </p>
    </div>
  );
}

/* ---------------- people panel ---------------- */

function PeoplePanel({
  isHost,
  participants,
  onAction,
}: {
  isHost: boolean;
  participants: Participant[];
  onAction: (action: Action, identity?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);

  const presenters = participants.filter(canPresent);
  const hands = participants.filter((p) => !canPresent(p) && handRaised(p));
  const others = participants
    .filter((p) => !canPresent(p) && !handRaised(p))
    .filter((p) => (p.name || "").toLowerCase().includes(query.toLowerCase()));

  const presentersFull = presenters.length >= MAX_PRESENTERS;
  const small =
    "rounded-full border border-neutral-700 px-3 py-1.5 text-xs hover:bg-neutral-800 disabled:opacity-40";

   function MicIcon({ p }: { p: Participant }) {
     if (!canTalk(p)) {
       return <MicOffIcon className="h-4 w-4 shrink-0 text-red-400" />;
     }
     return p.isMicrophoneEnabled ? (
       <MicOnIcon
         className={`h-4 w-4 shrink-0 ${
           p.isSpeaking ? "text-emerald-400" : "text-neutral-400"
         }`}
       />
     ) : (
       <MicOffIcon className="h-4 w-4 shrink-0 text-neutral-600" />
     );
   }

  function HostButtons({
    p,
    video,
  }: {
    p: Participant;
    video: "allow" | "remove" | "none";
  }) {
    if (!isHost || p.isLocal) return null;
    return (
      <span className="flex flex-wrap justify-end gap-1 shrink-0">
        <button className={small} onClick={() => onAction("mute", p.identity)}>
          Mute
        </button>
        {canTalk(p) ? (
          <button
            className={small}
            onClick={() => onAction("blockMic", p.identity)}
          >
            Block mic
          </button>
        ) : (
          <button
            className={small}
            onClick={() => onAction("unblockMic", p.identity)}
          >
            Unblock
          </button>
        )}
        {video === "allow" && (
          <button
            className={small}
            disabled={presentersFull}
            title={
              presentersFull
                ? `Limit is ${MAX_PRESENTERS} on camera`
                : undefined
            }
            onClick={() => onAction("allowVideo", p.identity)}
          >
            Allow video
          </button>
        )}
        {video === "remove" && (
          <button
            className={small}
            onClick={() => onAction("removeVideo", p.identity)}
          >
            Remove video
          </button>
        )}
        <button
          className={small}
          onClick={() => onAction("remove", p.identity)}
        >
          Remove
        </button>
      </span>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-5 text-sm">
      <section>
        <h3 className="text-xs uppercase tracking-wide text-neutral-500 mb-2">
          Presenters ({presenters.length})
        </h3>
        <ul className="space-y-2">
          {presenters.map((p) => (
            <li
              key={p.identity}
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5"
            >
              <span className="flex items-center gap-2 min-w-0">
                <MicIcon p={p} />
                <span className="truncate">
                  {p.name || "Speaker"}
                  {p.isLocal ? " (you)" : ""}
                </span>
              </span>
              <HostButtons p={p} video="remove" />
            </li>
          ))}
        </ul>
      </section>

      {hands.length > 0 && (
        <section>
          <h3 className="text-xs uppercase tracking-wide text-neutral-500 mb-2">
            Hands raised ({hands.length})
          </h3>
          <ul className="space-y-2">
            {hands.map((p) => (
              <li
                key={p.identity}
                className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MicIcon p={p} />
                  <span className="flex min-w-0 items-center gap-1.5">
                    <HandIcon className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="truncate">{p.name || "Student"}</span>
                  </span>
                </span>
                {isHost && (
                  <span className="flex flex-wrap justify-end gap-1 shrink-0">
                    <button
                      className={small}
                      disabled={presentersFull}
                      onClick={() => onAction("allowVideo", p.identity)}
                    >
                      Allow video
                    </button>
                    <button
                      className={small}
                      onClick={() => onAction("mute", p.identity)}
                    >
                      Mute
                    </button>
                    <button
                      className={small}
                      onClick={() => onAction("lowerHand", p.identity)}
                    >
                      Dismiss
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="text-xs uppercase tracking-wide text-neutral-500 mb-2">
          Everyone else ({others.length})
        </h3>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people"
          className="w-full mb-2 rounded bg-neutral-900 border border-neutral-800 px-2 py-2 text-sm"
        />
        <ul className="space-y-2">
          {others.slice(0, limit).map((p) => (
            <li
              key={p.identity}
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5"
            >
              <span className="flex items-center gap-2 min-w-0">
                <MicIcon p={p} />
                <span className="truncate">
                  {p.name || "Student"}
                  {p.isLocal ? " (you)" : ""}
                </span>
              </span>
              <HostButtons p={p} video="allow" />
            </li>
          ))}
        </ul>
        {others.length > limit && (
          <button
            className={`${small} mt-2`}
            onClick={() => setLimit((l) => l + 50)}
          >
            Show more ({others.length - limit})
          </button>
        )}
      </section>
    </div>
  );
}
