import { BarChart3 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/features/shared/components/EmptyState";

export interface ChartBucket {
  label: string;
  value: number;
  tone?: "brand" | "accent";
}

interface BarChartCardProps {
  title: string;
  subtitle: string;
  buckets: ReadonlyArray<ChartBucket>;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function BarChartCard({
  title,
  subtitle,
  buckets,
  emptyTitle = "No records to visualize",
  emptyDescription = "Analytics populate automatically from real database activity.",
}: BarChartCardProps) {
  const maxValue = Math.max(0, ...buckets.map((b) => b.value));

  if (buckets.length === 0 || maxValue === 0) {
    return (
      <Card className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="text-xs text-muted">{subtitle}</p>
        </div>
        <EmptyState icon={BarChart3} title={emptyTitle} description={emptyDescription} />
      </Card>
    );
  }

  return (
    <Card className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>

      <div className="space-y-3" role="list" aria-label={title}>
        {buckets.map((bucket) => {
          const widthPct = Math.max(4, Math.round((bucket.value / maxValue) * 100));
          const barClass = bucket.tone === "accent" ? "bg-accent" : "bg-brand";

          return (
            <div key={bucket.label} role="listitem" className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-medium text-foreground">{bucket.label}</span>
                <span className="font-mono font-semibold tabular-nums text-muted">
                  {bucket.value}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={`h-full rounded-full transition-[width] duration-200 ${barClass}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
