import { cin } from "@/lib/ui";

export type PillTone =
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "neutral"
  | "forest";

export function StatusPill({
  label,
  tone = "neutral",
  dot = false,
  pulse = false,
}: {
  label: string;
  tone?: PillTone;
  dot?: boolean;
  pulse?: boolean;
}) {
  return (
    <span className="pill" data-tone={tone}>
      {dot ? <span className={cin("pill-dot", pulse && "pulse-dot")} /> : null}
      {label}
    </span>
  );
}
