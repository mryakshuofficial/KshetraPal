"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, QrCode, Search } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import type { StaffPassportItem } from "@/types/phase08-10";

interface StaffPassportPanelProps {
  communitySlug: string;
  canManageStaff: boolean;
  passports: StaffPassportItem[];
}

export function StaffPassportPanel({
  communitySlug,
  canManageStaff,
  passports,
}: StaffPassportPanelProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/staff/passport`;

  const [fullName, setFullName] = useState("");
  const [designation, setDesignation] = useState("");
  const [lookupCode, setLookupCode] = useState("");
  const [verifiedLookup, setVerifiedLookup] = useState<StaffPassportItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await postCommunityAction<{ passportCode: string }>(endpoint, "issue_passport", {
      fullName: fullName || "Staff Member",
      designation: designation || "Facility Staff",
      policeVerificationStatus: "verified",
    });
    setBusy(false);
    setFeedback(
      res.ok
        ? `Issued Universal Staff Passport ${res.data.passportCode} (external sharing defaults OFF).`
        : res.message
    );
    if (res.ok) router.refresh();
  }

  async function handleToggleConsent(passportId: string, consent: boolean) {
    setBusy(true);
    const res = await postCommunityAction(endpoint, "toggle_consent", { passportId, consent });
    setBusy(false);
    setFeedback(
      res.ok ? `External verification consent ${consent ? "enabled" : "withdrawn"}.` : res.message
    );
    if (res.ok) router.refresh();
  }

  async function handleVerifyLookup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setVerifiedLookup(null);
    const res = await postCommunityAction<StaffPassportItem>(endpoint, "verify_external", {
      passportCode: lookupCode,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.message);
      return;
    }
    setVerifiedLookup(res.data);
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <QrCode className="h-4 w-4 text-brand" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">
          Universal Staff Passport &amp; Consent Governance
        </h3>
      </div>

      {feedback ? (
        <Alert tone="info" title="Staff Passport">
          {feedback}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {canManageStaff ? (
          <form onSubmit={handleIssue} className="space-y-3 rounded-lg border border-border p-4">
            <p className="text-xs font-semibold text-foreground">Issue Consent-Gated QR Passport</p>
            <Input
              label="Staff Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label="Designation"
              required
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
            />
            <Button type="submit" size="sm" loading={busy}>
              Issue Passport
            </Button>
          </form>
        ) : null}

        <form
          onSubmit={handleVerifyLookup}
          className="space-y-3 rounded-lg border border-border p-4"
        >
          <p className="text-xs font-semibold text-foreground">
            Verify External Staff Passport (Requires Explicit Consent)
          </p>
          <Input
            label="Passport Code"
            placeholder="KP-STF-..."
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
          />
          <Button type="submit" size="sm" variant="secondary" loading={busy}>
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Verify Code</span>
          </Button>
          {verifiedLookup ? (
            <div className="rounded bg-surface-subtle p-2.5 text-xs">
              <p className="font-semibold text-foreground">
                {verifiedLookup.fullName} — {verifiedLookup.designation}
              </p>
              <p className="text-muted">Police Status: {verifiedLookup.policeVerificationStatus}</p>
            </div>
          ) : null}
        </form>
      </div>

      <div className="space-y-2 text-xs">
        {passports.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3"
          >
            <div>
              <p className="font-semibold text-foreground">
                <span className="font-mono text-brand">{p.passportCode}</span> · {p.fullName} (
                {p.designation})
              </p>
              <p className="text-muted">Police Verification: {p.policeVerificationStatus}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={p.externalShareConsent ? "success" : "neutral"}>
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                {p.externalShareConsent ? "Cross-Society Consent ON" : "Private to Home Society"}
              </Badge>
              <Button
                size="sm"
                variant="secondary"
                loading={busy}
                onClick={() => handleToggleConsent(p.id, !p.externalShareConsent)}
              >
                {p.externalShareConsent ? "Revoke Consent" : "Allow External Verify"}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
