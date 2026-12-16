"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  KeyRound,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { PersonalAccountOverviewData } from "@/services/account.service";
import { ROLE_LABELS } from "@/types/tenant";

interface AccountDashboardConsoleProps {
  data: PersonalAccountOverviewData;
}

export function AccountDashboardConsole({ data }: AccountDashboardConsoleProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(data.user.fullName ?? "");
  const [savingName, setSavingName] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const [joinInput, setJoinInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const activeMemberships = data.memberships.filter((m) => m.status === "active");

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setProfileFeedback(null);
    setSavingName(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ fullName }),
      });

      const payload = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !payload.ok) {
        setProfileFeedback({
          tone: "error",
          message: payload.error?.message ?? "Unable to update profile.",
        });
        return;
      }

      setProfileFeedback({ tone: "success", message: "Account profile updated." });
      router.refresh();
    } finally {
      setSavingName(false);
    }
  }

  function handleJoinSubmit(event: React.FormEvent) {
    event.preventDefault();
    setJoinError(null);
    const raw = joinInput.trim();
    if (!raw) {
      setJoinError("Paste your community registration link/code or invitation token.");
      return;
    }

    try {
      if (raw.includes("code=") || raw.includes("token=")) {
        const parsed = raw.startsWith("http")
          ? new URL(raw)
          : new URL(raw.startsWith("/") ? `http://local${raw}` : `http://local/?${raw}`);
        const code = parsed.searchParams.get("code");
        const token = parsed.searchParams.get("token");
        if (code) {
          router.push(`/register?code=${encodeURIComponent(code)}`);
          return;
        }
        if (token) {
          router.push(`/register?token=${encodeURIComponent(token)}`);
          return;
        }
      }
    } catch {
      // Fallback to raw code/token checks below.
    }

    if (raw.startsWith("kp_")) {
      router.push(`/register?code=${encodeURIComponent(raw)}`);
      return;
    }

    if (raw.length >= 24) {
      router.push(`/register?token=${encodeURIComponent(raw)}`);
      return;
    }

    setJoinError("Enter a valid registration code (kp_...), invitation token, or full link.");
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge tone="brand">Verified Account</Badge>
            {data.user.isSuperAdmin ? <Badge tone="accent">Super Admin</Badge> : null}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {data.user.fullName ?? "Personal Account"}
          </h1>
          <p className="font-mono text-xs text-muted">{data.user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data.user.isSuperAdmin ? (
            <Link
              href="/super-admin/dashboard"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Super Admin Console
            </Link>
          ) : null}
          <Link
            href="/create-community"
            className={buttonClasses({ variant: "primary", size: "sm" })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Community
          </Link>
          <LogoutButton />
        </div>
      </div>

      {activeMemberships.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Your Community Workspaces</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeMemberships.map((m) => (
              <Link
                key={m.communityId}
                href={
                  m.role === "resident" || m.role === "tenant" || m.role === "family_member"
                    ? `/c/${m.communitySlug}/resident`
                    : `/c/${m.communitySlug}/dashboard`
                }
                className="flex items-center justify-between rounded-lg border border-border bg-background p-4 hover:border-brand/50"
              >
                <div>
                  <p className="font-semibold text-foreground">{m.communityName}</p>
                  <Badge tone="brand" className="mt-1">
                    {ROLE_LABELS[m.role]}
                  </Badge>
                </div>
                <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">My Community Applications</h2>
            </div>
            <Link
              href="/create-community"
              className="text-xs font-semibold text-accent hover:underline"
            >
              + Apply for New Community
            </Link>
          </div>

          {data.applications.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-xs text-muted">
              <Building2 className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
              <p className="mt-2 font-semibold text-foreground">No community applications yet</p>
              <p className="mt-1">
                Submit a new community onboarding request for review, or join an existing society
                using a registration link from your committee.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border text-xs">
              {data.applications.map((app) => (
                <div key={app.id} className="space-y-2 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{app.communityName}</p>
                      <p className="text-muted">
                        {app.communityType} • {app.location} • {app.approximateProperties} units
                      </p>
                    </div>
                    <Badge
                      tone={
                        app.status === "approved"
                          ? "success"
                          : app.status === "pending"
                            ? "accent"
                            : "neutral"
                      }
                    >
                      {app.status}
                    </Badge>
                  </div>
                  {app.status === "rejected" && app.rejectionReason ? (
                    <Alert tone="error" title="Rejection Reason">
                      {app.rejectionReason}
                    </Alert>
                  ) : null}
                  {app.status === "approved" && app.createdCommunitySlug ? (
                    <Link
                      href={`/c/${app.createdCommunitySlug}/dashboard`}
                      className={buttonClasses({ variant: "primary", size: "sm" })}
                    >
                      Open Community Dashboard
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                  <p className="font-mono text-[11px] text-muted">Ref: {app.id}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2>Join Existing Community</h2>
            </div>
            <p className="text-xs text-muted">
              Paste the registration link/code or invitation token shared by your community admin.
            </p>
            {joinError ? <Alert tone="error">{joinError}</Alert> : null}
            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <Input
                label="Registration Code or Invite Link"
                placeholder="kp_... or /register?code=..."
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
              />
              <Button type="submit" variant="secondary" size="md" className="w-full">
                Continue Onboarding
              </Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Settings className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2>Account Settings</h2>
            </div>
            {profileFeedback ? (
              <Alert tone={profileFeedback.tone}>{profileFeedback.message}</Alert>
            ) : null}
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Button type="submit" variant="primary" size="sm" loading={savingName}>
                Save Name
              </Button>
            </form>
            <div className="border-t border-border pt-3">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-brand hover:underline"
              >
                Reset / Change Password via Email
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
