"use client";

import type { ReactNode } from "react";
import { useLocalParticipant, useRoomContext } from "@livekit/components-react";
import Sheet from "./Sheet";
import MenuRow from "./MenuRow";
import RecordButton from "@/components/RecordButton";
import {
  ChatIcon,
  CopyIcon,
  HandIcon,
  LeaveIcon,
  MicIcon,
  MicOffIcon,
  MoreIcon,
  ScreenIcon,
  SlidersIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
} from "./icons";

export type Panel = "chat" | "people" | null;

/* ---------------- top bar ---------------- */

function BarButton({
  active,
  label,
  onClick,
  alert,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  alert?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`relative flex h-10 items-center gap-1.5 rounded-full px-3 text-sm transition ${
        active || alert
          ? "bg-emerald-600 text-white"
          : "bg-neutral-900 text-neutral-200 hover:bg-neutral-800"
      }`}
    >
      {children}
    </button>
  );
}

export function TopBar({
  title,
  roleLabel,
  videoLive,
  elapsed,
  isRecording,
  panel,
  onPanel,
  peopleCount,
  handsCount,
  unread,
}: {
  title?: string;
  roleLabel: string;
  videoLive: boolean;
  elapsed: string;
  isRecording: boolean;
  panel: Panel;
  onPanel: (p: "chat" | "people") => void;
  peopleCount: number;
  handsCount: number;
  unread: number;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-neutral-800 bg-neutral-950 px-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Live
        </span>
        <span className="font-mono text-sm tabular-nums text-neutral-400">
          {elapsed}
        </span>
        {title && (
          <span className="truncate text-sm font-medium text-neutral-100">
            {title}
          </span>
        )}
        <span className="hidden truncate text-sm text-neutral-300 sm:block">
          {roleLabel}
        </span>
        {videoLive && (
          <span className="hidden rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300 sm:block">
            Video on
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {isRecording && (
          <span className="flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1.5 text-xs font-medium text-red-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            REC
            <span className="hidden sm:inline">· audio only</span>
          </span>
        )}
        <BarButton
          label={unread > 0 ? `Chat, ${unread} unread` : "Chat"}
          active={panel === "chat"}
          alert={unread > 0}
          onClick={() => onPanel("chat")}
        >
          <ChatIcon className="h-[18px] w-[18px]" />
          <span className="hidden sm:inline">Chat</span>
          {unread > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-semibold text-emerald-700">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </BarButton>
        <BarButton
          label="People"
          active={panel === "people"}
          onClick={() => onPanel("people")}
        >
          <UsersIcon className="h-[18px] w-[18px]" />
          <span>{peopleCount}</span>
          {handsCount > 0 && (
            <span className="flex items-center gap-0.5 rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-neutral-950">
              <HandIcon className="h-3 w-3" />
              {handsCount}
            </span>
          )}
        </BarButton>
      </div>
    </header>
  );
}

/* ---------------- bottom control dock ---------------- */

function DockButton({
  label,
  onClick,
  active,
  danger,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const tone = danger
    ? "bg-red-600 text-white hover:bg-red-500"
    : active
      ? "bg-emerald-600 text-white hover:bg-emerald-500"
      : "bg-neutral-800 text-neutral-100 hover:bg-neutral-700";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className="flex w-14 min-w-0 flex-col items-center gap-1.5 disabled:opacity-40"
    >
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 sm:w-14 sm:rounded-2xl ${tone}`}
      >
        {children}
      </span>
      <span className="w-full truncate text-center text-[11px] leading-none text-neutral-400">
        {label}
      </span>
    </button>
  );
}

export function ControlDock({
  isHost,
  iCanPresent,
  micBlocked,
  handUp,
  onToggleHand,
  onAudio,
  onMore,
  notify,
}: {
  isHost: boolean;
  iCanPresent: boolean;
  micBlocked: boolean;
  handUp: boolean;
  onToggleHand: () => void;
  onAudio: () => void;
  onMore: () => void;
  notify: (message: string) => void;
}) {
  const room = useRoomContext();
  const {
    localParticipant,
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
  } = useLocalParticipant();

  const canShare =
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices &&
    "getDisplayMedia" in navigator.mediaDevices;

  async function run(task: () => Promise<unknown>, failMessage: string) {
    try {
      await task();
    } catch {
      notify(failMessage);
    }
  }

  return (
    <nav
      aria-label="Call controls"
      className="flex shrink-0 items-start justify-center gap-3 border-t border-neutral-800 bg-neutral-950 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:gap-5"
    >
      <DockButton
        label={isMicrophoneEnabled ? "Mute" : "Unmute"}
        active={isMicrophoneEnabled}
        disabled={micBlocked}
        onClick={() =>
          run(
            () => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled),
            "Could not use the microphone. Allow it in your browser.",
          )
        }
      >
        {isMicrophoneEnabled ? <MicIcon /> : <MicOffIcon />}
      </DockButton>

      {iCanPresent && (
        <DockButton
          label="Camera"
          active={isCameraEnabled}
          onClick={() =>
            run(
              () => localParticipant.setCameraEnabled(!isCameraEnabled),
              "Could not use the camera. Allow it in your browser.",
            )
          }
        >
          {isCameraEnabled ? <VideoIcon /> : <VideoOffIcon />}
        </DockButton>
      )}

      {iCanPresent && canShare && (
        <DockButton
          label="Share"
          active={isScreenShareEnabled}
          onClick={() =>
            run(
              () =>
                localParticipant.setScreenShareEnabled(!isScreenShareEnabled),
              "Screen sharing was cancelled.",
            )
          }
        >
          <ScreenIcon />
        </DockButton>
      )}

      {!isHost && (
        <DockButton
          label={handUp ? "Lower" : "Hand"}
          active={handUp}
          onClick={onToggleHand}
        >
          <HandIcon />
        </DockButton>
      )}

      <DockButton label="Audio" onClick={onAudio}>
        <SlidersIcon />
      </DockButton>

      {isHost && (
        <DockButton label="More" onClick={onMore}>
          <MoreIcon />
        </DockButton>
      )}

      <DockButton label="Leave" danger onClick={() => room.disconnect()}>
        <LeaveIcon />
      </DockButton>
    </nav>
  );
}

/* ---------------- host controls sheet ---------------- */

export function HostMenu({
  token,
  notify,
  onMuteAll,
  onCopyLink,
  onEnd,
  onClose,
}: {
  token: string;
  notify: (message: string) => void;
  onMuteAll: () => void;
  onCopyLink: () => void;
  onEnd: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Class controls" onClose={onClose}>
      <div className="space-y-2">
        <MenuRow
          icon={<MicOffIcon />}
          title="Mute everyone"
          hint="Turns off every student's microphone"
          onClick={() => {
            onMuteAll();
            onClose();
          }}
        />
        <MenuRow
          icon={<CopyIcon />}
          title="Copy student link"
          hint="Share it so students can join"
          onClick={() => {
            onCopyLink();
            onClose();
          }}
        />
        <RecordButton token={token} notify={notify} onDone={onClose} />
        <MenuRow
          tone="danger"
          icon={<LeaveIcon />}
          title="End class for everyone"
          hint="Everyone is disconnected"
          onClick={() => {
            onClose();
            onEnd();
          }}
        />
      </div>
    </Sheet>
  );
}
