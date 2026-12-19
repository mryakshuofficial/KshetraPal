import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type AlertTone = "info" | "success" | "warning" | "error";

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

const TONE_MAP: Record<AlertTone, { wrapper: string; Icon: typeof Info }> = {
  info: {
    wrapper: "border-brand/25 bg-brand-soft text-foreground",
    Icon: Info,
  },
  success: {
    wrapper: "border-success/25 bg-success-soft text-foreground",
    Icon: CheckCircle2,
  },
  warning: {
    wrapper: "border-warning/30 bg-warning-soft text-foreground",
    Icon: TriangleAlert,
  },
  error: {
    wrapper: "border-danger/30 bg-danger-soft text-foreground",
    Icon: AlertCircle,
  },
};

export function Alert({ tone = "info", title, children, className }: AlertProps) {
  const { wrapper, Icon } = TONE_MAP[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-lg border px-4 py-3 text-sm", wrapper, className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="text-xs leading-5 text-foreground/85">{children}</div>
      </div>
    </div>
  );
}
