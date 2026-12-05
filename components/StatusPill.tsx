import type { ReactNode } from "react";

type Tone = "ok" | "warn" | "danger" | "neutral";

const classByTone: Record<Tone, string> = {
  ok: "pill",
  warn: "pill pill-warn",
  danger: "pill pill-danger",
  neutral: "pill pill-neutral",
};

export function StatusPill({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return <span className={classByTone[tone]}>{children}</span>;
}
