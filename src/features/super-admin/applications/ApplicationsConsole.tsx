"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardList, Eye, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmReasonDialog } from "@/features/shared/components/ConfirmReasonDialog";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import type { CommunityCreationRequestItem } from "@/types/governance";

interface ApplicationsConsoleProps {
  applications: CommunityCreationRequestItem[];
}

type StatusTab = "all" | "pending" | "approved" | "rejected";

export function ApplicationsConsole({ applications }: ApplicationsConsoleProps) {
  const router = useRouter();
  const [tab, setTab] = useState<StatusTab>("pending");
  const [selected, setSelected] = useState<CommunityCreationRequestItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<CommunityCreationRequestItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  const filtered =
    tab === "all" ? applications : applications.filter((application) => application.status === tab);

  async function submitDecision(
    applicationId: string,
    decision: "approve" | "reject",
    rejectionReason = ""
  ) {
    setFeedback(null);
    setBusyId(applicationId);
    try {
      const response = await fetch("/api/super-admin/applications/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ applicationId, decision, rejectionReason }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { status: string; communitySlug?: string; invitationPath?: string };
        error?: { message: string };
      };

      if (!response.ok || !payload.ok || !payload.data) {
        setFeedback({
          tone: "error",
          message: payload.error?.message ?? "Unable to review application.",
        });
        return;
      }

      setRejectTarget(null);
      setSelected(null);
      setFeedback({
        tone: "success",
        message:
          payload.data.status === "approved"
            ? `Community approved at /c/${payload.data.communitySlug}/dashboard. Owner invite: ${payload.data.invitationPath ?? ""}`
            : "Application rejected and reason recorded.",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <Alert tone={feedback.tone} title="Application Review">
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(["pending", "approved", "rejected", "all"] as const).map((statusKey) => {
          const count =
            statusKey === "all"
              ? applications.length
              : applications.filter((a) => a.status === statusKey).length;
          return (
            <Button
              key={statusKey}
              size="sm"
              variant={tab === statusKey ? "primary" : "secondary"}
              onClick={() => setTab(statusKey)}
            >
              <span className="capitalize">{statusKey}</span>
              <span className="font-mono text-[11px] opacity-80">({count})</span>
            </Button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={`No ${tab === "all" ? "" : tab} applications`}
          description="Applications submitted from /create-community appear here for review."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Community</th>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Location &amp; Scale</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-background/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{item.communityName}</p>
                      <p className="text-xs text-muted">{item.communityType}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-foreground">{item.applicantName}</p>
                      <p className="font-mono text-xs text-muted">{item.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      <p>{item.location}</p>
                      <p>{item.approximateProperties} properties</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          item.status === "pending"
                            ? "accent"
                            : item.status === "approved"
                              ? "success"
                              : "neutral"
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => setSelected(item)}>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Inspect</span>
                        </Button>
                        {item.status === "pending" ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              loading={busyId === item.id}
                              onClick={() => submitDecision(item.id, "approve")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Approve</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === item.id}
                              onClick={() => setRejectTarget(item)}
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Reject</span>
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <SlideOverDrawer
        open={Boolean(selected)}
        title={selected?.communityName ?? "Application Details"}
        subtitle={selected ? `${selected.communityType} · ${selected.location}` : undefined}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <div className="space-y-5 text-sm">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                Applicant Information
              </p>
              <p className="font-medium text-foreground">{selected.applicantName}</p>
              <p className="font-mono text-xs text-muted">{selected.email}</p>
              <p className="text-xs text-muted">{selected.mobile}</p>
            </div>

            <div className="space-y-1.5 border-t border-border pt-4">
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                Community Information
              </p>
              <p className="text-xs text-muted">
                Approximate properties:{" "}
                <span className="font-semibold text-foreground">
                  {selected.approximateProperties}
                </span>
              </p>
              {selected.message ? (
                <p className="rounded-md bg-background p-3 text-xs leading-5 text-muted">
                  {selected.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5 border-t border-border pt-4">
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                Review History
              </p>
              <p className="text-xs text-muted">
                Submitted: {new Date(selected.createdAt).toLocaleString()}
              </p>
              {selected.reviewedAt ? (
                <p className="text-xs text-muted">
                  Reviewed: {new Date(selected.reviewedAt).toLocaleString()}
                </p>
              ) : null}
              {selected.rejectionReason ? (
                <Alert tone="warning" title="Rejection Reason">
                  {selected.rejectionReason}
                </Alert>
              ) : null}
            </div>

            {selected.status === "pending" ? (
              <div className="flex gap-2 border-t border-border pt-4">
                <Button
                  variant="primary"
                  size="md"
                  loading={busyId === selected.id}
                  onClick={() => submitDecision(selected.id, "approve")}
                  className="flex-1"
                >
                  Approve &amp; Activate
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  disabled={busyId === selected.id}
                  onClick={() => setRejectTarget(selected)}
                  className="flex-1"
                >
                  Reject
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </SlideOverDrawer>

      <ConfirmReasonDialog
        open={Boolean(rejectTarget)}
        title={`Reject ${rejectTarget?.communityName ?? "Application"}`}
        description="Provide a clear reason for declining this community onboarding request."
        confirmLabel="Reject Application"
        reasonLabel="Rejection Reason"
        reasonPlaceholder="e.g. Duplicate community application or unverified committee details..."
        loading={Boolean(rejectTarget && busyId === rejectTarget.id)}
        onCancel={() => setRejectTarget(null)}
        onConfirm={async (reason) => {
          if (rejectTarget) {
            await submitDecision(rejectTarget.id, "reject", reason);
          }
        }}
      />
    </div>
  );
}
