import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";

interface StatCardProps {
  label: string;
  value: number | string;
  helper?: string;
  icon: LucideIcon;
  tone?: "brand" | "accent" | "neutral";
}

export function StatCard({ label, value, helper, icon: Icon, tone = "brand" }: StatCardProps) {
  const iconStyle =
    tone === "accent"
      ? "bg-accent-soft text-accent"
      : tone === "neutral"
        ? "bg-surface-subtle text-muted"
        : "bg-brand-soft text-brand";

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
            {value}
          </p>
        </div>
        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${iconStyle}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      {helper ? <p className="mt-2.5 text-xs text-muted">{helper}</p> : null}
    </Card>
  );
}
