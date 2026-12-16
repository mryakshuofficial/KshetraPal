"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Eye, PauseCircle, PlayCircle, Search } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { COMMUNITY_TYPES } from "@/config/site";
import { ConfirmReasonDialog } from "@/features/shared/components/ConfirmReasonDialog";
import { EmptyState } from "@/features/shared/components/EmptyState";
import type { CommunityDirectoryItem } from "@/types/governance";

interface CommunityDirectoryTableProps {
  items: CommunityDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
  initialFilters: {
    q: string;
    type: string;
    status: string;
    from: string;
    to: string;
  };
}

const TYPE_OPTIONS = COMMUNITY_TYPES.map((t) => ({ label: t, value: t }));
const STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Suspended", value: "suspended" },
  { label: "Archived", value: "archived" },
];

export function CommunityDirectoryTable({
  items,
  total,
  page,
  pageSize,
  initialFilters,
}: CommunityDirectoryTableProps) {
  const router = useRouter();
  const [suspendTarget, setSuspendTarget] = useState<CommunityDirectoryItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  async function runLifecycleAction(
    communityId: string,
    action: "suspend" | "reactivate",
    reason = ""
  ) {
    setFeedback(null);
    setBusyId(communityId);
    try {
      const response = await fetch("/api/super-admin/communities/lifecycle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ communityId, action, reason }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        error?: { message: string };
      };

      if (!response.ok || !payload.ok) {
        setFeedback({
          tone: "error",
          message: payload.error?.message ?? "Unable to update community status.",
        });
        return;
      }

      setSuspendTarget(null);
      setFeedback({
        tone: "success",
        message:
          action === "suspend"
            ? "Community suspended and audit event recorded."
            : "Community reactivated successfully.",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <Alert tone={feedback.tone} title="Community Status">
          {feedback.message}
        </Alert>
      ) : null}

      <Card className="p-4">
        <form method="GET" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <Input
            name="q"
            label="Search Name"
            defaultValue={initialFilters.q}
            placeholder="Search community..."
          />
          <Select
            name="type"
            label="Type"
            placeholder="All types"
            defaultValue={initialFilters.type}
            options={TYPE_OPTIONS}
          />
          <Select
            name="status"
            label="Status"
            placeholder="All statuses"
            defaultValue={initialFilters.status}
            options={STATUS_OPTIONS}
          />
          <Input name="from" type="date" label="Created From" defaultValue={initialFilters.from} />
          <Input name="to" type="date" label="Created To" defaultValue={initialFilters.to} />
          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="md" className="flex-1">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filter</span>
            </Button>
            <Link
              href="/super-admin/communities"
              className={buttonClasses({ variant: "secondary", size: "md" })}
            >
              Reset
            </Link>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Matching Communities"
          description="No communities match the current filters. Approve a pending application or broaden your search."
          action={
            <Link
              href="/super-admin/applications"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Review Applications
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Community</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3 text-right">Properties</th>
                  <th className="px-4 py-3 text-right">Members</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-background/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/super-admin/communities/${item.id}`}
                        className="font-semibold text-foreground hover:text-brand hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="font-mono text-xs text-muted">/c/{item.slug}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{item.communityType}</td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          item.status === "active"
                            ? "success"
                            : item.status === "suspended"
                              ? "accent"
                              : "neutral"
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {item.ownerEmail ?? "Pending activation"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {item.propertyCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {item.memberCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Link
                          href={`/super-admin/communities/${item.id}`}
                          className={buttonClasses({ variant: "secondary", size: "sm" })}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View</span>
                        </Link>
                        {item.status === "active" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === item.id}
                            onClick={() => setSuspendTarget(item)}
                          >
                            <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Suspend</span>
                          </Button>
                        ) : item.status === "suspended" ? (
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busyId === item.id}
                            onClick={() => runLifecycleAction(item.id, "reactivate")}
                          >
                            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reactivate</span>
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted">
            <span>
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link
                  href={`/super-admin/communities?page=${page - 1}&q=${encodeURIComponent(initialFilters.q)}&type=${encodeURIComponent(initialFilters.type)}&status=${encodeURIComponent(initialFilters.status)}`}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  Previous
                </Link>
              ) : null}
              {page < totalPages ? (
                <Link
                  href={`/super-admin/communities?page=${page + 1}&q=${encodeURIComponent(initialFilters.q)}&type=${encodeURIComponent(initialFilters.type)}&status=${encodeURIComponent(initialFilters.status)}`}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  Next
                </Link>
              ) : null}
            </div>
          </div>
        </Card>
      )}

      <ConfirmReasonDialog
        open={Boolean(suspendTarget)}
        title={`Suspend ${suspendTarget?.name ?? "Community"}`}
        description="Suspending blocks community portal access until reactivated. Permanent deletion is intentionally disabled."
        confirmLabel="Confirm Suspension"
        reasonLabel="Suspension Reason"
        reasonPlaceholder="Explain the governance or compliance reason for suspension..."
        loading={Boolean(suspendTarget && busyId === suspendTarget.id)}
        onCancel={() => setSuspendTarget(null)}
        onConfirm={async (reason) => {
          if (suspendTarget) {
            await runLifecycleAction(suspendTarget.id, "suspend", reason);
          }
        }}
      />
    </div>
  );
}
