"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Baby, Droplet, HeartPulse, ShieldAlert, Stethoscope } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { cn } from "@/lib/utils/cn";
import type { SafetyHubData } from "@/types/phase08-10";

interface SafetyConsoleProps {
  communitySlug: string;
  data: SafetyHubData;
}

type SafetyTab = "sos" | "blood_medical" | "senior_kids";

export function SafetyConsole({ communitySlug, data }: SafetyConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/safety`;

  const [tab, setTab] = useState<SafetyTab>("sos");
  const [sosType, setSosType] = useState<
    "medical" | "fire" | "security" | "lift_entrapment" | "other"
  >("medical");
  const [sosLocation, setSosLocation] = useState("");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [donorConsent, setDonorConsent] = useState(true);
  const [bloodFilter, setBloodFilter] = useState("all");

  const [seniorHour, setSeniorHour] = useState("10");
  const [seniorNote, setSeniorNote] = useState("");
  const [childName, setChildName] = useState("");
  const [childAge, setChildAge] = useState("8");
  const [guardiansRaw, setGuardiansRaw] = useState("");

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  async function act(action: string, payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    router.refresh();
  }

  const filteredDonors = data.bloodDonors.filter(
    (d) => bloodFilter === "all" || d.bloodGroup === bloodFilter
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Emergency, Medical &amp; Family Safety
        </h1>
        <p className="text-sm text-muted">
          One-tap community SOS alerts, opt-in blood donor matching, senior daily check-ins, and
          parent-verified child gate safety.
        </p>
      </div>

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === "success" ? "Updated" : "Action Failed"}
        >
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { key: "sos", label: `SOS Alerts (${data.sosAlerts.length})` },
            { key: "blood_medical", label: `Blood & Medical (${data.bloodDonors.length})` },
            { key: "senior_kids", label: "Senior Check-ins & Kids Safety" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "min-h-11 cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold",
              tab === t.key
                ? "bg-brand text-brand-foreground"
                : "border border-border bg-surface text-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "sos" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 border-danger/30 p-5 lg:col-span-5">
            <div className="flex items-center gap-2 text-base font-bold text-danger">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              <span>One-Tap Community SOS</span>
            </div>
            <Alert tone="warning" title="External Emergency Notice">
              Alerts community security desk &amp; records emergency logs immediately. No automatic
              112/ambulance dispatch gateway is configured—always call local emergency numbers
              directly for life-threatening emergencies.
            </Alert>
            <Select
              label="Emergency Type"
              value={sosType}
              onChange={(e) => setSosType(e.target.value as typeof sosType)}
              options={[
                { label: "Medical Emergency", value: "medical" },
                { label: "Fire / Smoke", value: "fire" },
                { label: "Security Threat / Intrusion", value: "security" },
                { label: "Lift Entrapment", value: "lift_entrapment" },
                { label: "Other Urgent Assistance", value: "other" },
              ]}
            />
            <Input
              label="Location / Flat / Lift / Gate"
              required
              placeholder="e.g. Tower B Lift 2, or Flat B-402"
              value={sosLocation}
              onChange={(e) => setSosLocation(e.target.value)}
            />
            <Button
              variant="accent"
              className="w-full"
              loading={busy}
              onClick={() =>
                act(
                  "trigger_sos",
                  { emergencyType: sosType, locationNote: sosLocation || "Unspecified unit" },
                  "SOS alert logged for community security & emergency response."
                )
              }
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Trigger SOS Alert Now</span>
            </Button>
          </Card>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="text-sm font-semibold text-foreground">Emergency Response Log</h2>
            {data.sosAlerts.length === 0 ? (
              <EmptyState
                icon={HeartPulse}
                title="No active SOS alerts"
                description="Triggered SOS requests and resolution notes appear here scoped strictly by security authorization."
              />
            ) : (
              data.sosAlerts.map((alert) => (
                <Card key={alert.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {alert.emergencyType.replaceAll("_", " ").toUpperCase()} ·{" "}
                      {alert.locationNote}
                    </p>
                    <Badge tone={alert.status === "resolved" ? "success" : "accent"}>
                      {alert.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    Triggered by {alert.triggeredByName} ·{" "}
                    {new Date(alert.createdAt).toLocaleString()}
                  </p>
                  <p className="text-[11px] text-muted">{alert.dispatchChannelNote}</p>
                  {data.canManageSafety && alert.status !== "resolved" ? (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy}
                        onClick={() =>
                          act(
                            "update_sos",
                            { alertId: alert.id, status: "responding" },
                            "Marked responding."
                          )
                        }
                      >
                        Mark Responding
                      </Button>
                      <Button
                        size="sm"
                        loading={busy}
                        onClick={() =>
                          act(
                            "update_sos",
                            {
                              alertId: alert.id,
                              status: "resolved",
                              resolutionNote: "Situation resolved safely.",
                            },
                            "SOS alert resolved."
                          )
                        }
                      >
                        Resolve
                      </Button>
                    </div>
                  ) : null}
                </Card>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "blood_medical" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 p-5 lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Droplet className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Opt-In Blood Donor Settings</span>
            </div>
            <p className="text-xs text-muted">
              Only residents who explicitly grant consent are listed. Withdraw anytime—personal
              phone numbers stay private.
            </p>
            <Select
              label="Blood Group"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => ({
                label: g,
                value: g,
              }))}
            />
            <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={donorConsent}
                onChange={(e) => setDonorConsent(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span>Show my blood group to verified community members for donation requests</span>
            </label>
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                act(
                  "upsert_blood_donor",
                  {
                    bloodGroup,
                    consentGranted: donorConsent,
                    isAvailable: donorConsent,
                    contactPreference: "in_app_request",
                  },
                  donorConsent ? "Blood donor consent saved." : "Consent withdrawn cleanly."
                )
              }
            >
              {donorConsent ? "Save Donor Consent" : "Withdraw Donor Consent"}
            </Button>

            <div className="border-t border-border pt-4">
              <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Stethoscope className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Verified Medical Professionals ({data.medicalResponders.length})</span>
              </div>
              {data.medicalResponders.length === 0 ? (
                <p className="text-xs text-muted">
                  Verified Doctors &amp; Nurses opted into Neighbor Network appear here
                  automatically.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {data.medicalResponders.map((m) => (
                    <li key={m.membershipId} className="rounded border border-border p-2.5">
                      <span className="font-semibold text-foreground">{m.name}</span> —{" "}
                      <span className="text-muted">{m.profession}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Opt-In Blood Donors</h2>
              <Select
                aria-label="Filter by blood group"
                value={bloodFilter}
                onChange={(e) => setBloodFilter(e.target.value)}
                options={[
                  { label: "All Groups", value: "all" },
                  ...["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => ({
                    label: g,
                    value: g,
                  })),
                ]}
              />
            </div>
            {filteredDonors.length === 0 ? (
              <EmptyState
                icon={Droplet}
                title="No matching consented donors"
                description="Community members can opt in safely with zero public phone exposure."
              />
            ) : (
              filteredDonors.map((d) => (
                <Card key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {d.memberName} · <Badge tone="accent">{d.bloodGroup}</Badge>
                    </p>
                    <p className="text-xs text-muted">
                      {d.consentGranted && d.isAvailable
                        ? "Opted in & available"
                        : "Hidden / paused"}
                    </p>
                  </div>
                  {!d.isOwnProfile && d.consentGranted && d.isAvailable ? (
                    <Button
                      size="sm"
                      loading={busy}
                      onClick={() =>
                        act(
                          "request_blood",
                          {
                            donorProfileId: d.id,
                            urgency: "urgent",
                            note: "Urgent community blood donation request.",
                          },
                          "Donation contact request sent privately."
                        )
                      }
                    >
                      Request Donation Contact
                    </Button>
                  ) : null}
                </Card>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "senior_kids" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold text-foreground">Senior Citizen Daily Check-In</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Daily Schedule Hour (5-22)"
                type="number"
                min={5}
                max={22}
                value={seniorHour}
                onChange={(e) => setSeniorHour(e.target.value)}
              />
              <Input
                label="Short Status Note"
                placeholder="All good today!"
                value={seniorNote}
                onChange={(e) => setSeniorNote(e.target.value)}
              />
            </div>
            <Button
              loading={busy}
              onClick={() =>
                act(
                  "log_senior_checkin",
                  {
                    scheduleHour: Number(seniorHour) || 10,
                    note: seniorNote || "I am okay today.",
                  },
                  "Today's safety check-in recorded."
                )
              }
            >
              Tap &ldquo;I&apos;m Okay&rdquo; Today
            </Button>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              {data.seniorCheckins.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded border border-border p-2.5"
                >
                  <div>
                    <p className="font-semibold text-foreground">{s.memberName}</p>
                    <p className="text-muted">
                      {s.checkedInDate} · {s.note}
                    </p>
                  </div>
                  <Badge tone={s.status === "checked_in" ? "success" : "accent"}>{s.status}</Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Baby className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Kids Safety &amp; Authorized Gate Verification</span>
            </div>
            <p className="text-xs text-muted">
              Child records are encrypted in transit and restricted strictly to the parent, gate
              security, and operations admins.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Child Name"
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
              />
              <Input
                label="Age"
                type="number"
                min={1}
                max={17}
                value={childAge}
                onChange={(e) => setChildAge(e.target.value)}
              />
            </div>
            <Input
              label="Authorized Guardians (comma separated)"
              placeholder="Mother, Father, Grandmother"
              value={guardiansRaw}
              onChange={(e) => setGuardiansRaw(e.target.value)}
            />
            <Button
              variant="secondary"
              loading={busy}
              onClick={() =>
                act(
                  "create_child_profile",
                  {
                    childName,
                    ageYears: Number(childAge) || 8,
                    authorizedGuardiansRaw: guardiansRaw || "Parent",
                    exitAlertEnabled: true,
                  },
                  "Child safety profile saved."
                )
              }
            >
              Register Child Safety Profile
            </Button>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              {data.childProfiles.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded border border-border p-2.5"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {c.childName} ({c.ageYears} yrs)
                    </p>
                    <p className="text-muted">Guardians: {c.authorizedGuardians.join(", ")}</p>
                  </div>
                  {data.canManageSafety ? (
                    <Button
                      size="sm"
                      loading={busy}
                      onClick={() =>
                        act(
                          "trigger_child_exit",
                          {
                            childProfileId: c.id,
                            guardianName: c.authorizedGuardians[0] ?? "Guardian",
                            gateName: "Main Gate",
                          },
                          "Gate exit verification logged for parent."
                        )
                      }
                    >
                      Log Gate Exit
                    </Button>
                  ) : null}
                </div>
              ))}
              {data.childExitRequests.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded bg-surface-subtle p-2.5"
                >
                  <span>
                    Exit: {ex.childName} with {ex.guardianName} ({ex.gateName})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={ex.status === "approved" ? "success" : "accent"}>
                      {ex.status}
                    </Badge>
                    {ex.status === "pending_parent" ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          act(
                            "decide_child_exit",
                            { exitRequestId: ex.id, status: "approved" },
                            "Approved exit."
                          )
                        }
                      >
                        Approve
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
