"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PauseCircle, PlayCircle, Save } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { COMMUNITY_TYPES } from "@/config/site";
import { ConfirmReasonDialog } from "@/features/shared/components/ConfirmReasonDialog";
import { HIERARCHY_MODES, MODULE_KEYS } from "@/schemas/super-admin";
import type { CommunityDetailData } from "@/types/governance";

interface CommunityDetailEditorProps {
  community: CommunityDetailData;
}

const TYPE_OPTIONS = COMMUNITY_TYPES.map((t) => ({ label: t, value: t }));
const HIERARCHY_OPTIONS = HIERARCHY_MODES.map((m) => ({ label: m.replace("_", " "), value: m }));

export function CommunityDetailEditor({ community }: CommunityDetailEditorProps) {
  const router = useRouter();
  const [name, setName] = useState(community.name);
  const [communityType, setCommunityType] = useState(community.communityType);
  const [location, setLocation] = useState(community.location ?? "");
  const [approximateUnits, setApproximateUnits] = useState(
    community.approximateUnits ? String(community.approximateUnits) : ""
  );
  const [description, setDescription] = useState(community.description ?? "");
  const [hierarchyMode, setHierarchyMode] = useState(community.propertyHierarchyMode);
  const [saving, setSaving] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [togglingModule, setTogglingModule] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  async function handleSaveDetails(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const response = await fetch(`/api/super-admin/communities/${community.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name,
          communityType,
          location,
          approximateUnits: approximateUnits ? Number(approximateUnits) : null,
          description,
          propertyHierarchyMode: hierarchyMode,
        }),
      });
      const payload = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !payload.ok) {
        setFeedback({ tone: "error", message: payload.error?.message ?? "Save failed." });
        return;
      }
      setFeedback({ tone: "success", message: "Platform community details saved." });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleLifecycle(action: "activate" | "suspend" | "reactivate", reason = "") {
    setFeedback(null);
    setLifecycleBusy(true);
    try {
      const response = await fetch("/api/super-admin/communities/lifecycle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ communityId: community.id, action, reason }),
      });
      const payload = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !payload.ok) {
        setFeedback({ tone: "error", message: payload.error?.message ?? "Action failed." });
        return;
      }
      setSuspendOpen(false);
      setFeedback({ tone: "success", message: `Community ${action} completed.` });
      router.refresh();
    } finally {
      setLifecycleBusy(false);
    }
  }

  async function handleToggleModule(moduleKey: string, nextEnabled: boolean) {
    setFeedback(null);
    setTogglingModule(moduleKey);
    try {
      const response = await fetch("/api/super-admin/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          communityId: community.id,
          moduleKey,
          enabled: nextEnabled,
        }),
      });
      const payload = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !payload.ok) {
        setFeedback({ tone: "error", message: payload.error?.message ?? "Module toggle failed." });
        return;
      }
      router.refresh();
    } finally {
      setTogglingModule(null);
    }
  }

  const moduleMap = new Map(community.modules.map((m) => [m.moduleKey, m.enabled]));

  return (
    <div className="space-y-6">
      {feedback ? (
        <Alert tone={feedback.tone} title="Community Update">
          {feedback.message}
        </Alert>
      ) : null}

      {community.status === "suspended" && community.suspensionReason ? (
        <Alert tone="warning" title="Community Suspended">
          Reason: {community.suspensionReason}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground">Platform-Managed Details</h2>
            <Badge tone={community.status === "active" ? "success" : "accent"}>
              {community.status}
            </Badge>
          </div>

          <form onSubmit={handleSaveDetails} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Community Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Select
                label="Community Type"
                value={communityType}
                options={TYPE_OPTIONS}
                onChange={(e) => setCommunityType(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <Input
                label="Approximate Units"
                type="number"
                value={approximateUnits}
                onChange={(e) => setApproximateUnits(e.target.value)}
              />
              <Select
                label="Property Hierarchy"
                value={hierarchyMode}
                options={HIERARCHY_OPTIONS}
                onChange={(e) =>
                  setHierarchyMode(
                    e.target.value as "flexible" | "multi_tower" | "sector_plot" | "direct_units"
                  )
                }
              />
            </div>

            <Textarea
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <Button type="submit" variant="primary" size="md" loading={saving}>
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Details</span>
              </Button>

              {community.status === "active" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={lifecycleBusy}
                  onClick={() => setSuspendOpen(true)}
                >
                  <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Suspend Community</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="accent"
                  size="md"
                  loading={lifecycleBusy}
                  onClick={() => handleLifecycle("reactivate")}
                >
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reactivate Community</span>
                </Button>
              )}
            </div>
          </form>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Enabled Modules</h2>
            <div className="space-y-2">
              {MODULE_KEYS.map((key) => {
                const enabled = moduleMap.get(key) ?? false;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2"
                  >
                    <span className="font-mono text-xs text-foreground">{key}</span>
                    <Button
                      size="sm"
                      variant={enabled ? "primary" : "secondary"}
                      loading={togglingModule === key}
                      onClick={() => handleToggleModule(key, !enabled)}
                    >
                      {enabled ? "Enabled" : "Disabled"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Branding Snapshot</h2>
            {community.branding ? (
              <div className="space-y-2 text-xs text-muted">
                <p>Display Name: {community.branding.communityName}</p>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 rounded border border-border"
                      style={{ backgroundColor: community.branding.primaryColor }}
                    />
                    {community.branding.primaryColor}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 rounded border border-border"
                      style={{ backgroundColor: community.branding.secondaryColor }}
                    />
                    {community.branding.secondaryColor}
                  </span>
                </div>
                <p>Theme: {community.branding.themePreference}</p>
              </div>
            ) : (
              <p className="text-xs text-muted">Using platform defaults.</p>
            )}
          </Card>
        </div>
      </div>

      <ConfirmReasonDialog
        open={suspendOpen}
        title={`Suspend ${community.name}`}
        description="Suspending prevents community members from accessing this portal until reactivated."
        confirmLabel="Confirm Suspension"
        reasonLabel="Suspension Reason"
        reasonPlaceholder="Provide a clear compliance or administrative reason..."
        loading={lifecycleBusy}
        onCancel={() => setSuspendOpen(false)}
        onConfirm={async (reason) => {
          await handleLifecycle("suspend", reason);
        }}
      />
    </div>
  );
}
