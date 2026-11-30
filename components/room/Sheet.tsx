"use client";

import { useEffect, type ReactNode } from "react";
import { CloseIcon } from "./icons";

// Bottom sheet on phones, centred dialog on larger screens.
export default function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />
      <div className="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl border border-neutral-800 bg-neutral-900 pb-[env(safe-area-inset-bottom)] shadow-2xl animate-[sheet-in_160ms_ease-out] md:max-w-md md:rounded-3xl">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-neutral-700 md:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-5">{children}</div>
      </div>
    </div>
  );
}
