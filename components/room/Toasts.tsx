"use client";

import { useCallback, useRef, useState } from "react";
import { ChatIcon, HandIcon } from "./icons";

export type ToastTone = "hand" | "chat" | "info";
type Toast = { id: number; text: string; tone: ToastTone };

// Small pop-ups that disappear by themselves (3 seconds by default).
export function useToasts(ms = 3000) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const push = useCallback(
    (text: string, tone: ToastTone = "info") => {
      const id = nextId.current++;
      setToasts((cur) => [...cur.slice(-3), { id, text, tone }]);
      setTimeout(() => setToasts((cur) => cur.filter((t) => t.id !== id)), ms);
    },
    [ms],
  );

  return { toasts, push };
}

export function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <>
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="flex max-w-full items-center gap-2 rounded-full border border-neutral-700 bg-neutral-800/95 px-4 py-2 text-sm shadow-lg animate-[sheet-in_160ms_ease-out]"
        >
          {t.tone === "hand" && (
            <HandIcon className="h-4 w-4 shrink-0 text-amber-400" />
          )}
          {t.tone === "chat" && (
            <ChatIcon className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span className="truncate">{t.text}</span>
        </div>
      ))}
    </>
  );
}
