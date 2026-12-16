import { Card } from "@/components/ui/Card";

interface ActiveRatioCardProps {
  active: number;
  suspended: number;
  archived: number;
}

export function ActiveRatioCard({ active, suspended, archived }: ActiveRatioCardProps) {
  const total = active + suspended + archived;
  const activePct = total > 0 ? Math.round((active / total) * 100) : 0;

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Active vs Suspended Status</h3>
          <p className="text-xs text-muted">Live community lifecycle breakdown</p>
        </div>
        <span className="font-mono text-lg font-bold tabular-nums text-brand">{activePct}%</span>
      </div>

      <div className="h-3 w-full overflow-hidden rounded-full bg-surface-subtle">
        {total > 0 ? (
          <div className="flex h-full w-full">
            <div
              className="bg-brand transition-[width] duration-200"
              style={{ width: `${(active / total) * 100}%` }}
              title={`Active: ${active}`}
            />
            <div
              className="bg-accent transition-[width] duration-200"
              style={{ width: `${(suspended / total) * 100}%` }}
              title={`Suspended: ${suspended}`}
            />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
        <div className="rounded-md bg-background p-2.5">
          <p className="text-muted">Active</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-brand">{active}</p>
        </div>
        <div className="rounded-md bg-background p-2.5">
          <p className="text-muted">Suspended</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-accent">
            {suspended}
          </p>
        </div>
        <div className="rounded-md bg-background p-2.5">
          <p className="text-muted">Archived</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
            {archived}
          </p>
        </div>
      </div>
    </Card>
  );
}
