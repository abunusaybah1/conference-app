"use client";

import type { Participant } from "livekit-client";
import { HandIcon, MicOffIcon } from "./icons";

const COLORS = [
  "bg-emerald-900/70 text-emerald-200",
  "bg-sky-900/70 text-sky-200",
  "bg-violet-900/70 text-violet-200",
  "bg-amber-900/70 text-amber-200",
  "bg-rose-900/70 text-rose-200",
  "bg-teal-900/70 text-teal-200",
  "bg-indigo-900/70 text-indigo-200",
  "bg-fuchsia-900/70 text-fuchsia-200",
];

// Same person, same colour, every time
function colorFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

// A faceless person: head and shoulders, no features
function Silhouette({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
    </svg>
  );
}

function Avatar({
  p,
  size,
  hand,
  showMute,
}: {
  p: Participant;
  size: "lg" | "md" | "sm";
  hand: boolean;
  showMute: boolean;
}) {
  const dims =
    size === "lg"
      ? "h-20 w-20 md:h-24 md:w-24"
      : size === "md"
        ? "h-14 w-14 md:h-16 md:w-16"
        : "h-11 w-11";
  const icon =
    size === "lg"
      ? "h-12 w-12 md:h-14 md:w-14"
      : size === "md"
        ? "h-9 w-9"
        : "h-7 w-7";
  const width = size === "lg" ? "w-24" : "w-20";
  const label = `${p.name || "Guest"}${p.isLocal ? " (you)" : ""}`;

  return (
    <div className={`flex ${width} shrink-0 flex-col items-center gap-1.5`}>
      <div
        className={`relative flex ${dims} items-center justify-center rounded-full ring-4 transition ${colorFor(
          p.identity,
        )} ${p.isSpeaking ? "ring-emerald-500" : "ring-neutral-800"}`}
      >
        <Silhouette className={icon} />
        {hand && (
          <span className="absolute -right-1 -top-1 rounded-full bg-amber-500 p-1 text-neutral-950">
            <HandIcon className="h-3 w-3" />
          </span>
        )}
        {showMute && !p.isMicrophoneEnabled && (
          <span className="absolute -bottom-1 -right-1 rounded-full bg-neutral-900 p-1 text-neutral-400">
            <MicOffIcon className="h-3 w-3" />
          </span>
        )}
      </div>
      <span
        className="line-clamp-2 w-full break-words text-center text-xs leading-tight text-neutral-300"
        title={label}
      >
        {label}
      </span>
    </div>
  );
}

// Everyone who is in the class, as faceless avatars with their names.
// Shown big when nobody is on video, and as a small row under the video.
export default function MemberAvatars({
  members,
  variant,
  caption,
  hasHand,
  isPresenter,
  onMore,
  max = 60,
}: {
  members: Participant[];
  variant: "stage" | "strip";
  caption?: string;
  hasHand: (p: Participant) => boolean;
  isPresenter: (p: Participant) => boolean;
  onMore: () => void;
  max?: number;
}) {
  const shown = members.slice(0, max);
  const hidden = members.length - shown.length;
  const size = variant === "strip" ? "sm" : members.length > 24 ? "md" : "lg";

  const more = hidden > 0 && (
    <button
      onClick={onMore}
      className="flex h-11 shrink-0 items-center rounded-full bg-neutral-800 px-4 text-sm text-neutral-200 hover:bg-neutral-700"
    >
      +{hidden} more
    </button>
  );

  if (variant === "strip") {
    return (
      <div className="flex shrink-0 items-start gap-3 overflow-x-auto border-t border-neutral-800 px-3 py-2">
        {shown.map((p) => (
          <Avatar
            key={p.identity}
            p={p}
            size="sm"
            hand={hasHand(p)}
            showMute={isPresenter(p)}
          />
        ))}
        {more}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center gap-6 overflow-y-auto px-4 py-6 text-center">
      <div className="my-auto flex w-full flex-col items-center gap-6">
        {caption && <p className="font-medium text-neutral-200">{caption}</p>}
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-5">
          {shown.map((p) => (
            <Avatar
              key={p.identity}
              p={p}
              size={size}
              hand={hasHand(p)}
              showMute={isPresenter(p)}
            />
          ))}
        </div>
        {more}
        <p className="text-sm text-neutral-500">
          {members.length} {members.length === 1 ? "person" : "people"} in class
        </p>
      </div>
    </div>
  );
}
