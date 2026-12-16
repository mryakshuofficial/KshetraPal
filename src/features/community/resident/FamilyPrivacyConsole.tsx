"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HeartHandshake, Lock, ShieldCheck, Users } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import type { ResidentHouseholdData } from "@/types/resident-experience";

interface FamilyPrivacyConsoleProps {
  communitySlug: string;
  data: ResidentHouseholdData;
}

export function FamilyPrivacyConsole({ communitySlug, data }: FamilyPrivacyConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/household`;
  const h = data.household;

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Household & Privacy settings state
  const [propertyId, setPropertyId] = useState(h?.propertyId ?? data.myProperties[0]?.id ?? "");
  const [householdName, setHouseholdName] = useState(h?.householdName ?? "My Household");
  const [occupancyRole, setOccupancyRole] = useState<"owner" | "tenant" | "family">(
    h?.occupancyRole ?? "owner"
  );
  const [preferredSimpleMode, setPreferredSimpleMode] = useState(h?.preferredSimpleMode ?? false);
  const [bloodGroup, setBloodGroup] = useState(h?.bloodGroup ?? "");
  const [emergencyName, setEmergencyName] = useState(h?.emergencyContactName ?? "");
  const [emergencyPhone, setEmergencyPhone] = useState(h?.emergencyContactPhone ?? "");
  const [showVehicleToSecurity, setShowVehicleToSecurity] = useState(
    h?.privacySettings.showVehicleToSecurity ?? true
  );
  const [allowDirectoryListing, setAllowDirectoryListing] = useState(
    h?.privacySettings.allowDirectoryListing ?? false
  );
  const [allowSkillSharing, setAllowSkillSharing] = useState(
    h?.privacySettings.allowSkillSharing ?? false
  );
  const [shareEmergencyContact, setShareEmergencyContact] = useState(
    h?.privacySettings.shareEmergencyContact ?? false
  );
  const [notifyNotices, setNotifyNotices] = useState(h?.notificationPreferences.notices ?? true);
  const [notifyBills, setNotifyBills] = useState(h?.notificationPreferences.bills ?? true);
  const [notifyVisitors, setNotifyVisitors] = useState(h?.notificationPreferences.visitors ?? true);
  const [notifyEvents, setNotifyEvents] = useState(h?.notificationPreferences.events ?? true);

  // Add family member form
  const [memberName, setMemberName] = useState("");
  const [relationship, setRelationship] = useState("Spouse");
  const [ageGroup, setAgeGroup] = useState<"adult" | "senior" | "youth" | "child">("adult");
  const [occupation, setOccupation] = useState("");
  const [canApproveVisitors, setCanApproveVisitors] = useState(false);
  const [canBookAmenities, setCanBookAmenities] = useState(false);
  const [canViewBills, setCanViewBills] = useState(false);
  const [canRaiseComplaints, setCanRaiseComplaints] = useState(true);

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
      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Saved" : "Error"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Lock className="h-4 w-4 text-brand" aria-hidden="true" />
            <h3>Household Profile, Privacy &amp; Accessibility</h3>
          </div>

          <Select
            label="Linked Property"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            placeholder="Select unit (if assigned)"
            options={data.myProperties.map((p) => ({
              label: `${p.propertyNumber} (${p.propertyType.replaceAll("_", " ")})`,
              value: p.id,
            }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Household Name"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
            />
            <Select
              label="Occupancy Role"
              value={occupancyRole}
              onChange={(e) => setOccupancyRole(e.target.value as typeof occupancyRole)}
              options={[
                { label: "Owner Household", value: "owner" },
                { label: "Tenant Household", value: "tenant" },
                { label: "Family Member", value: "family" },
              ]}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Blood Group (Optional)"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              placeholder="O+"
            />
            <Input
              label="Emergency Contact"
              value={emergencyName}
              onChange={(e) => setEmergencyName(e.target.value)}
            />
            <Input
              label="Emergency Phone"
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-surface-subtle p-3 text-xs">
            <p className="font-semibold text-foreground">Privacy, Accessibility &amp; Alerts</p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={preferredSimpleMode}
                onChange={(e) => setPreferredSimpleMode(e.target.checked)}
              />
              <span>Default to Simplified Senior Citizen / Large-Tile Portal</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showVehicleToSecurity}
                onChange={(e) => setShowVehicleToSecurity(e.target.checked)}
              />
              <span>Share vehicle pass details with authorized gate security</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowDirectoryListing}
                onChange={(e) => setAllowDirectoryListing(e.target.checked)}
              />
              <span>Allow professional directory listing (controlled separately with consent)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowSkillSharing}
                onChange={(e) => setAllowSkillSharing(e.target.checked)}
              />
              <span>Notify me about neighborhood skill-sharing &amp; volunteering</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={shareEmergencyContact}
                onChange={(e) => setShareEmergencyContact(e.target.checked)}
              />
              <span>Allow committee/security emergency access to emergency contact</span>
            </label>
            <div className="flex flex-wrap gap-4 border-t border-border pt-2">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifyNotices}
                  onChange={(e) => setNotifyNotices(e.target.checked)}
                />
                <span>Notice Alerts</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifyBills}
                  onChange={(e) => setNotifyBills(e.target.checked)}
                />
                <span>Bill Reminders</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifyVisitors}
                  onChange={(e) => setNotifyVisitors(e.target.checked)}
                />
                <span>Visitor Alerts</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifyEvents}
                  onChange={(e) => setNotifyEvents(e.target.checked)}
                />
                <span>Events</span>
              </label>
            </div>
          </div>

          <Button
            className="w-full"
            loading={busy}
            onClick={() =>
              runAction(
                "upsert_household",
                {
                  propertyId: propertyId || null,
                  householdName,
                  occupancyRole,
                  preferredSimpleMode,
                  bloodGroup,
                  emergencyContactName: emergencyName,
                  emergencyContactPhone: emergencyPhone,
                  showVehicleToSecurity,
                  allowDirectoryListing,
                  allowSkillSharing,
                  shareEmergencyContact,
                  notifyNotices,
                  notifyBills,
                  notifyVisitors,
                  notifyEvents,
                  notifyAmenities: true,
                },
                "Household and privacy preferences saved."
              )
            }
          >
            Save Household &amp; Privacy Settings
          </Button>
        </Card>

        <div className="space-y-5">
          <Card className="space-y-3 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <HeartHandshake className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3>Add Family Member &amp; Permissions</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Full Name"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
              />
              <Input
                label="Relationship"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="Parent / Spouse / Child"
              />
              <Select
                label="Age Group"
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as typeof ageGroup)}
                options={[
                  { label: "Adult", value: "adult" },
                  { label: "Senior Citizen", value: "senior" },
                  { label: "Youth", value: "youth" },
                  { label: "Child", value: "child" },
                ]}
              />
              <Input
                label="Occupation (Optional)"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={canApproveVisitors}
                  onChange={(e) => setCanApproveVisitors(e.target.checked)}
                />
                <span>Approve Visitors</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={canBookAmenities}
                  onChange={(e) => setCanBookAmenities(e.target.checked)}
                />
                <span>Book Amenities</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={canViewBills}
                  onChange={(e) => setCanViewBills(e.target.checked)}
                />
                <span>View Maintenance Bills</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={canRaiseComplaints}
                  onChange={(e) => setCanRaiseComplaints(e.target.checked)}
                />
                <span>Submit Complaints</span>
              </label>
            </div>

            <Button
              variant="accent"
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "add_family_member",
                  {
                    fullName: memberName,
                    relationship,
                    ageGroup,
                    occupation,
                    canApproveVisitors,
                    canBookAmenities,
                    canViewBills,
                    canRaiseComplaints,
                  },
                  "Family member added to household.",
                  () => {
                    setMemberName("");
                    setOccupation("");
                  }
                )
              }
            >
              Add Family Member
            </Button>
          </Card>

          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                Registered Family Members ({data.familyMembers.length})
              </h3>
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            </div>
            {data.familyMembers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No family members listed"
                description="Add household members and assign visitor, amenity, or billing permissions."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {data.familyMembers.map((f) => (
                  <div key={f.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-foreground">{f.fullName}</span>
                        <span className="ml-2 text-muted">
                          {f.relationship} • {f.ageGroup}
                        </span>
                      </div>
                      <Badge tone={f.status === "active" ? "success" : "neutral"}>{f.status}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant={f.canApproveVisitors ? "primary" : "secondary"}
                        loading={busy}
                        onClick={() =>
                          runAction(
                            "update_family_permissions",
                            {
                              familyMemberId: f.id,
                              canApproveVisitors: !f.canApproveVisitors,
                              canBookAmenities: f.canBookAmenities,
                              canViewBills: f.canViewBills,
                              canRaiseComplaints: f.canRaiseComplaints,
                              status: f.status,
                            },
                            "Updated visitor permission."
                          )
                        }
                      >
                        Visitors: {f.canApproveVisitors ? "On" : "Off"}
                      </Button>
                      <Button
                        size="sm"
                        variant={f.canBookAmenities ? "primary" : "secondary"}
                        loading={busy}
                        onClick={() =>
                          runAction(
                            "update_family_permissions",
                            {
                              familyMemberId: f.id,
                              canApproveVisitors: f.canApproveVisitors,
                              canBookAmenities: !f.canBookAmenities,
                              canViewBills: f.canViewBills,
                              canRaiseComplaints: f.canRaiseComplaints,
                              status: f.status,
                            },
                            "Updated amenity booking permission."
                          )
                        }
                      >
                        Amenities: {f.canBookAmenities ? "On" : "Off"}
                      </Button>
                      <Button
                        size="sm"
                        variant={f.canViewBills ? "primary" : "secondary"}
                        loading={busy}
                        onClick={() =>
                          runAction(
                            "update_family_permissions",
                            {
                              familyMemberId: f.id,
                              canApproveVisitors: f.canApproveVisitors,
                              canBookAmenities: f.canBookAmenities,
                              canViewBills: !f.canViewBills,
                              canRaiseComplaints: f.canRaiseComplaints,
                              status: f.status,
                            },
                            "Updated billing view permission."
                          )
                        }
                      >
                        Bills: {f.canViewBills ? "On" : "Off"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
