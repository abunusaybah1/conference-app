import type { ReactNode } from "react";

export default function MenuRow({
  icon,
  title,
  hint,
  onClick,
  disabled,
  tone = "default",
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
}) {
  const colors =
    tone === "danger"
      ? "border-red-900/60 bg-red-950/40 text-red-200 hover:bg-red-950/70"
      : "border-neutral-800 bg-neutral-950 hover:bg-neutral-800";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition disabled:opacity-50 ${colors}`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        {hint && <span className="block text-xs text-neutral-400">{hint}</span>}
      </span>
    </button>
  );
}
