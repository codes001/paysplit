import { cn } from "@/lib/cn";

type Tone = "success" | "danger" | "warning" | "info" | "neutral";

const tones: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
  info: "bg-brand-50 text-brand-700",
  neutral: "bg-gray-50 text-gray-700 border border-gray-150",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Status → badge. Colour is never the only signal: the label is always text. */
const STATUS: Record<string, { tone: Tone; label: string }> = {
  success: { tone: "success", label: "Success" },
  successful: { tone: "success", label: "Successful" },
  completed: { tone: "success", label: "Completed" },
  approved: { tone: "success", label: "Approved" },
  active: { tone: "success", label: "Active" },
  pending: { tone: "warning", label: "Pending" },
  pending_review: { tone: "warning", label: "Pending review" },
  in_progress: { tone: "info", label: "In progress" },
  retrying: { tone: "warning", label: "Retrying" },
  partially_completed: { tone: "warning", label: "Partially completed" },
  partial: { tone: "warning", label: "Partially completed" },
  paused: { tone: "neutral", label: "Paused" },
  skipped: { tone: "neutral", label: "Skipped" },
  failed: { tone: "danger", label: "Failed" },
  rejected: { tone: "danger", label: "Rejected" },
  reversed: { tone: "neutral", label: "Reversed" },
  action_required: { tone: "danger", label: "Action required" },
  not_started: { tone: "neutral", label: "Not started" },
};

export function StatusBadge({ status, className }: { status: string | null | undefined; className?: string }) {
  const key = (status ?? "").toLowerCase();
  const s = STATUS[key] ?? { tone: "neutral" as Tone, label: key ? key.replace(/_/g, " ") : "Unknown" };
  return (
    <Badge tone={s.tone} className={cn("capitalize", className)}>
      {s.label}
    </Badge>
  );
}
