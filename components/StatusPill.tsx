import type { ReactNode } from "react";

type Tone = "ok" | "warn" | "danger" | "neutral" | "info";

const classByTone: Record<Tone, string> = {
  ok: "pill",
  warn: "pill pill-warn",
  danger: "pill pill-danger",
  neutral: "pill pill-neutral",
  info: "pill pill-info",
};

export function severityTone(
  severity: string,
): Tone {
  if (severity === "high") return "danger";
  if (severity === "medium") return "warn";
  if (severity === "info") return "info";
  return "neutral";
}

export function StatusPill({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return <span className={classByTone[tone]}>{children}</span>;
}
