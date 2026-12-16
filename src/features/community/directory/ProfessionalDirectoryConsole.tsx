"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Briefcase, PhoneOff, Search, Send } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import type {
  ProfessionalContactRequestItem,
  ProfessionalProfileItem,
} from "@/types/resident-experience";

interface ProfessionalDirectoryConsoleProps {
  communitySlug: string;
  canVerifyProfiles: boolean;
  ownProfile: ProfessionalProfileItem | null;
  directory: ProfessionalProfileItem[];
  contactRequests: ProfessionalContactRequestItem[];
}

export function ProfessionalDirectoryConsole({
  communitySlug,
  canVerifyProfiles,
  ownProfile,
  directory,
  contactRequests,
}: ProfessionalDirectoryConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/directory`;

  const [tab, setTab] = useState<"browse" | "my_profile" | "requests">("browse");
  const [searchProfession, setSearchProfession] = useState("");
  const [searchSkill, setSearchSkill] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<ProfessionalProfileItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // My profile form state
  const [displayName, setDisplayName] = useState(ownProfile?.displayName ?? "");
  const [occupation, setOccupation] = useState(ownProfile?.occupation ?? "");
  const [profession, setProfession] = useState(ownProfile?.profession ?? "");
  const [businessName, setBusinessName] = useState(ownProfile?.businessName ?? "");
  const [skillsText, setSkillsText] = useState((ownProfile?.skills ?? []).join(", "));
  const [servicesOffered, setServicesOffered] = useState(ownProfile?.servicesOffered ?? "");
  const [education, setEducation] = useState(ownProfile?.education ?? "");
  const [experienceYears, setExperienceYears] = useState(
    ownProfile?.experienceYears !== null && ownProfile?.experienceYears !== undefined
      ? String(ownProfile.experienceYears)
      : ""
  );
  const [serviceAvailability, setServiceAvailability] = useState(
    ownProfile?.serviceAvailability ?? "on_request"
  );
  const [directoryVisibility, setDirectoryVisibility] = useState(
    ownProfile?.directoryVisibility ?? "residents_only"
  );
  const [consentGranted, setConsentGranted] = useState(ownProfile?.consentGranted ?? false);
  const [maskedContactEnabled, setMaskedContactEnabled] = useState(
    ownProfile?.maskedContactEnabled ?? true
  );

  // Contact request drawer state
  const [reqSubject, setReqSubject] = useState("");
  const [reqMessage, setReqMessage] = useState("");
  const [reqChannel, setReqChannel] = useState<"in_app_message" | "masked_callback_later">(
    "in_app_message"
  );

  const filteredDirectory = useMemo(() => {
    const pq = searchProfession.trim().toLowerCase();
    const sq = searchSkill.trim().toLowerCase();
    return directory.filter((p) => {
      const okProf =
        !pq ||
        p.profession.toLowerCase().includes(pq) ||
        p.occupation.toLowerCase().includes(pq) ||
        p.displayName.toLowerCase().includes(pq);
      const okSkill =
        !sq ||
        p.skills.some((s) => s.toLowerCase().includes(sq)) ||
        (p.servicesOffered?.toLowerCase().includes(sq) ?? false);
      return okProf && okSkill;
    });
  }, [directory, searchProfession, searchSkill]);

  async function runAction(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onDone?: () => void
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onDone?.();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Alert tone="info" title="Consent-Based Privacy Protection">
        Personal phone numbers and email addresses are never displayed in the neighbor network.
        Neighbors can opt in, restrict visibility, withdraw consent at any time, or communicate via
        moderated contact requests (with masked calling abstraction ready for future integration).
      </Alert>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Updated" : "Error"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <Button
          size="sm"
          variant={tab === "browse" ? "primary" : "secondary"}
          onClick={() => setTab("browse")}
        >
          Search Directory ({directory.length})
        </Button>
        <Button
          size="sm"
          variant={tab === "my_profile" ? "primary" : "secondary"}
          onClick={() => setTab("my_profile")}
        >
          My Directory Profile &amp; Consent
        </Button>
        <Button
          size="sm"
          variant={tab === "requests" ? "primary" : "secondary"}
          onClick={() => setTab("requests")}
        >
          Contact Requests ({contactRequests.length})
        </Button>
      </div>

      {tab === "browse" ? (
        <div className="space-y-4">
          <Card className="grid gap-3 p-4 sm:grid-cols-2">
            <div className="relative">
              <Input
                placeholder="Search by profession (Doctor, Lawyer, Plumber, Architect...)"
                value={searchProfession}
                onChange={(e) => setSearchProfession(e.target.value)}
              />
              <Search
                className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted"
                aria-hidden="true"
              />
            </div>
            <Input
              placeholder="Filter by skill or service (Taxation, Pediatrics, Solar, React...)"
              value={searchSkill}
              onChange={(e) => setSearchSkill(e.target.value)}
            />
          </Card>

          {filteredDirectory.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No matching consented profiles"
              description="Only residents who have explicitly opted in with active consent appear in the community network."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDirectory.map((p) => (
                <Card key={p.id} className="flex flex-col justify-between space-y-3 p-5 text-xs">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{p.displayName}</p>
                        <p className="font-medium text-brand">
                          {p.profession} • {p.occupation}
                        </p>
                      </div>
                      {p.verifiedByAdmin ? (
                        <Badge tone="success">
                          <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                          Verified
                        </Badge>
                      ) : null}
                    </div>
                    {p.businessName ? <p className="text-muted">{p.businessName}</p> : null}
                    {p.servicesOffered ? (
                      <p className="line-clamp-2 text-muted">{p.servicesOffered}</p>
                    ) : null}
                    <div className="flex flex-wrap gap-1">
                      {p.skills.map((s) => (
                        <Badge key={s} tone="neutral">
                          {s}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted">
                      Availability: {p.serviceAvailability.replaceAll("_", " ")}
                      {p.experienceYears !== null ? ` • ${p.experienceYears} yrs exp` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    {!p.isOwnProfile && p.consentGranted && p.directoryVisibility !== "hidden" ? (
                      <Button size="sm" variant="primary" onClick={() => setSelectedProfile(p)}>
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Request Contact
                      </Button>
                    ) : null}
                    {canVerifyProfiles ? (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy}
                        onClick={() =>
                          runAction(
                            "verify_profile",
                            { profileId: p.id, verified: !p.verifiedByAdmin },
                            p.verifiedByAdmin ? "Verification removed." : "Profile verified."
                          )
                        }
                      >
                        {p.verifiedByAdmin ? "Unverify" : "Verify Profile"}
                      </Button>
                    ) : null}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "my_profile" ? (
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Manage Professional &amp; Skill Profile
            </h3>
            <Badge tone={consentGranted ? "success" : "neutral"}>
              {consentGranted ? "Opted In" : "Hidden / Consent Withdrawn"}
            </Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Display Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="Primary Profession (e.g., Doctor, Electrician, Lawyer)"
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
            />
            <Input
              label="Current Occupation / Title"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
            />
            <Input
              label="Practice / Business Name (Optional)"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
            <Input
              label="Skills (Comma separated)"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Wiring, Inverter Repair, Safety Audits"
            />
            <Input
              label="Education / Credentials (Optional)"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
            />
            <Input
              label="Years of Experience (Optional)"
              type="number"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
            />
            <Select
              label="Service Availability"
              value={serviceAvailability}
              onChange={(e) => setServiceAvailability(e.target.value)}
              options={[
                { label: "Available", value: "available" },
                { label: "Weekends Only", value: "weekends_only" },
                { label: "On Request", value: "on_request" },
                { label: "Currently Unavailable", value: "unavailable" },
              ]}
            />
            <Select
              label="Directory Visibility"
              value={directoryVisibility}
              onChange={(e) => setDirectoryVisibility(e.target.value)}
              options={[
                { label: "Community Residents Only", value: "residents_only" },
                { label: "Verified Neighbors", value: "verified_neighbors" },
                { label: "Hidden (Private)", value: "hidden" },
              ]}
            />
          </div>
          <Textarea
            label="Services Offered / Bio"
            value={servicesOffered}
            onChange={(e) => setServicesOffered(e.target.value)}
          />
          <div className="space-y-2 rounded-lg border border-border bg-surface-subtle p-3 text-xs">
            <label className="flex items-center gap-2 font-medium text-foreground">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
              />
              <span>
                I explicitly consent to list my profession and skills inside this community
                directory (uncheck to withdraw consent immediately).
              </span>
            </label>
            <label className="flex items-center gap-2 text-muted">
              <input
                type="checkbox"
                checked={maskedContactEnabled}
                onChange={(e) => setMaskedContactEnabled(e.target.checked)}
              />
              <span>Prepare masked callback requests (personal phone stays hidden)</span>
            </label>
          </div>
          <Button
            loading={busy}
            onClick={() =>
              runAction(
                "upsert_profile",
                {
                  displayName,
                  occupation,
                  profession,
                  businessName,
                  skillsText,
                  servicesOffered,
                  education,
                  experienceYears: experienceYears ? Number(experienceYears) : null,
                  serviceAvailability,
                  directoryVisibility,
                  consentGranted,
                  maskedContactEnabled,
                },
                consentGranted
                  ? "Directory profile and consent updated."
                  : "Consent withdrawn; your profile is now hidden from neighbors."
              )
            }
          >
            Save Profile &amp; Consent Preferences
          </Button>
        </Card>
      ) : null}

      {tab === "requests" ? (
        <Card className="space-y-4 p-5">
          <h3 className="text-sm font-semibold text-foreground">My Neighbor Contact Requests</h3>
          {contactRequests.length === 0 ? (
            <EmptyState
              icon={PhoneOff}
              title="No contact requests"
              description="In-app contact inquiries between neighbors appear here without revealing phone numbers."
            />
          ) : (
            <div className="divide-y divide-border text-xs">
              {contactRequests.map((r) => (
                <div key={r.id} className="space-y-1 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{r.subject}</span>
                    <div className="flex gap-1.5">
                      <Badge tone={r.isIncoming ? "accent" : "brand"}>
                        {r.isIncoming ? "Incoming" : "Sent"}
                      </Badge>
                      <Badge tone="neutral">{r.status}</Badge>
                    </div>
                  </div>
                  <p className="text-muted">{r.message}</p>
                  <p className="text-[11px] text-muted">
                    Channel: {r.preferredChannel.replaceAll("_", " ")} •{" "}
                    {new Date(r.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      <SlideOverDrawer
        open={Boolean(selectedProfile)}
        title={selectedProfile ? `Contact ${selectedProfile.displayName}` : "Request Contact"}
        subtitle={
          selectedProfile
            ? `${selectedProfile.profession} • Personal phone remains private`
            : undefined
        }
        onClose={() => setSelectedProfile(null)}
      >
        {selectedProfile ? (
          <div className="space-y-4 text-xs">
            <Input
              label="Subject"
              value={reqSubject}
              onChange={(e) => setReqSubject(e.target.value)}
              placeholder="Consultation or service inquiry"
            />
            <Select
              label="Preferred Channel"
              value={reqChannel}
              onChange={(e) => setReqChannel(e.target.value as typeof reqChannel)}
              options={[
                { label: "In-App Private Request", value: "in_app_message" },
                { label: "Masked Callback Request (Future Relay)", value: "masked_callback_later" },
              ]}
            />
            <Textarea
              label="Message"
              value={reqMessage}
              onChange={(e) => setReqMessage(e.target.value)}
            />
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "contact_request",
                  {
                    profileId: selectedProfile.id,
                    subject: reqSubject,
                    message: reqMessage,
                    preferredChannel: reqChannel,
                  },
                  "Contact request delivered privately.",
                  () => {
                    setReqSubject("");
                    setReqMessage("");
                    setSelectedProfile(null);
                  }
                )
              }
            >
              Send Private Request
            </Button>
          </div>
        ) : null}
      </SlideOverDrawer>
    </div>
  );
}
