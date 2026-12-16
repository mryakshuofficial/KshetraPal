"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Link2, Loader2, Users, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { RegistrationLinkSummary, ResidentAccessRequestItem } from "@/types/governance";

interface CommunityOnboardingConsoleProps {
  communitySlug: string;
  links: RegistrationLinkSummary[];
  requests: ResidentAccessRequestItem[];
}

const ROLE_OPTIONS = [
  { label: "Resident", value: "resident" },
  { label: "Tenant", value: "tenant" },
  { label: "Family Member", value: "family_member" },
];

export function CommunityOnboardingConsole({
  communitySlug,
  links,
  requests,
}: CommunityOnboardingConsoleProps) {
  const router = useRouter();
  const [label, setLabel] = useState("General Resident Intake");
  const [defaultRoleKey, setDefaultRoleKey] = useState("resident");
  const [creatingLink, setCreatingLink] = useState(false);
  const [generatedPath, setGeneratedPath] = useState<string | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  async function handleGenerateLink(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setGeneratedPath(null);
    setCreatingLink(true);

    try {
      const response = await fetch(`/api/c/${communitySlug}/registration-links`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ label, defaultRoleKey, expiresInDays: 14 }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { registrationPath: string };
        error?: { message: string };
      };

      if (!response.ok || !payload.ok || !payload.data) {
        setFeedback({
          tone: "error",
          title: "Link Generation Failed",
          message: payload.error?.message ?? "Unable to generate registration link.",
        });
        return;
      }

      setGeneratedPath(payload.data.registrationPath);
      router.refresh();
    } finally {
      setCreatingLink(false);
    }
  }

  async function handleReviewRequest(requestId: string, decision: "approve" | "reject") {
    setFeedback(null);
    setBusyRequestId(requestId);

    try {
      const response = await fetch(`/api/c/${communitySlug}/access-requests/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          requestId,
          decision,
          rejectionReason: decision === "reject" ? rejectionReason : "",
        }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { status: string; invitationPath?: string; emailDispatched?: boolean };
        error?: { message: string };
      };

      if (!response.ok || !payload.ok || !payload.data) {
        setFeedback({
          tone: "error",
          title: "Review Failed",
          message: payload.error?.message ?? "Unable to process access request.",
        });
        return;
      }

      if (payload.data.status === "approved") {
        setFeedback({
          tone: "success",
          title: "Resident Approved & Invited",
          message: `Invitation generated${
            payload.data.emailDispatched ? " and sent to local email inbox" : ""
          }. Activation path: ${payload.data.invitationPath ?? ""}`,
        });
      } else {
        setRejectingId(null);
        setRejectionReason("");
        setFeedback({
          tone: "success",
          title: "Access Request Rejected",
          message: "The rejection reason has been recorded.",
        });
      }

      router.refresh();
    } finally {
      setBusyRequestId(null);
    }
  }

  return (
    <div className="space-y-8">
      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.title}>
          {feedback.message}
        </Alert>
      ) : null}

      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Link2 className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>Generate Resident Registration Link</span>
        </div>

        <form onSubmit={handleGenerateLink} className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <Input
            label="Link Label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Tower A Residents"
          />
          <Select
            label="Default Role"
            options={ROLE_OPTIONS}
            value={defaultRoleKey}
            onChange={(e) => setDefaultRoleKey(e.target.value)}
          />
          <Button type="submit" variant="primary" size="md" loading={creatingLink}>
            {creatingLink ? "Generating..." : "Create Link"}
          </Button>
        </form>

        {generatedPath ? (
          <Alert tone="success" title="Shareable Registration Path">
            <span className="font-mono break-all">{generatedPath}</span>
          </Alert>
        ) : null}

        {links.length > 0 ? (
          <div className="border-t border-border pt-3 text-xs text-muted">
            Active &amp; recent links: {links.length} configured (hashes stored securely in DB).
          </div>
        ) : null}
      </Card>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Resident Access Requests</h2>
          <span className="text-xs text-muted">{requests.length} total</span>
        </div>

        {requests.length === 0 ? (
          <Card className="py-10 text-center">
            <Users className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-foreground">
              No Resident Requests Submitted Yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Generate a registration link above and share it with residents to review incoming
              submissions.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {requests.map((req) => {
              const isPending = req.status === "pending";
              const isBusy = busyRequestId === req.id;
              const isRejecting = rejectingId === req.id;

              return (
                <Card key={req.id} className="space-y-3">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground">{req.fullName}</h3>
                        <Badge
                          tone={
                            isPending ? "accent" : req.status === "approved" ? "success" : "neutral"
                          }
                        >
                          {req.status}
                        </Badge>
                        {req.occupancyType ? (
                          <Badge tone="neutral">{req.occupancyType}</Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted">
                        <span className="font-mono">{req.email}</span> · {req.mobile}
                      </p>
                      <p className="text-xs text-muted">
                        Property: {req.buildingBlock ?? "-"} / Floor {req.floorNumber ?? "-"} / Unit{" "}
                        <span className="font-medium text-foreground">{req.unitLabel}</span> (
                        {req.propertyType ?? "Unit"})
                      </p>
                      <p className="text-xs text-muted">
                        Household: {req.householdSize ?? 1} members · {req.relationship ?? "Member"}{" "}
                        · {req.occupation ?? "Not specified"}
                      </p>
                      {req.vehicles.length > 0 ? (
                        <p className="text-xs text-muted">Vehicles: {req.vehicles.join(", ")}</p>
                      ) : null}
                      {req.bloodGroupConsent && req.bloodGroup ? (
                        <p className="text-xs text-muted">
                          Blood Group (Consented): {req.bloodGroup}
                        </p>
                      ) : null}
                      {req.correctionRequestNote ? (
                        <p className="text-xs text-accent">
                          Correction Note: {req.correctionRequestNote}
                        </p>
                      ) : null}
                    </div>

                    {isPending ? (
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={isBusy}
                          onClick={() => handleReviewRequest(req.id, "approve")}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Approve &amp; Invite</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(isRejecting ? null : req.id);
                            setRejectionReason("");
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {req.rejectionReason ? (
                    <Alert tone="warning" title="Rejection Reason">
                      {req.rejectionReason}
                    </Alert>
                  ) : null}

                  {isRejecting ? (
                    <div className="space-y-3 rounded-md border border-border bg-background p-4">
                      <Input
                        label="Rejection Reason"
                        placeholder="Explain why this access request is declined"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="accent"
                          loading={isBusy}
                          onClick={() => handleReviewRequest(req.id, "reject")}
                        >
                          Confirm Rejection
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isBusy}
                          onClick={() => setRejectingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
