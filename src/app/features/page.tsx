import type { Metadata } from "next";
import { KeyRound, Layers, Lock, Palette, ShieldAlert, UserPlus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore identity, multi-tenancy, white-label branding, and planned modular features.",
};

const CORE_CAPABILITIES = [
  {
    title: "Invitation-Only Resident Access",
    description:
      "Admins share controlled registration links, review household & unit submissions, and dispatch email-locked invitation tokens.",
    icon: UserPlus,
  },
  {
    title: "Google OAuth & Email/Password",
    description:
      "Supports verified Google sign-in and password accounts via Supabase Auth SSR without creating duplicate user identities.",
    icon: KeyRound,
  },
  {
    title: "12-Role Permission Matrix",
    description:
      "Granular role separation across Super Admin, Committee office-bearers, Security Guards, Staff, Service Providers, Residents, Tenants, and Family Members.",
    icon: Lock,
  },
  {
    title: "Community White-Label Branding",
    description:
      "Per-community color palette, logo, welcome copy, and favicon isolated strictly inside each community portal.",
    icon: Palette,
  },
  {
    title: "Path & Subdomain Readiness",
    description:
      "Starts with clean /c/[communitySlug] portal paths while preparing tenant resolution for future community-slug.kshetrapal.com domains.",
    icon: Layers,
  },
  {
    title: "Append-Only Security Audit Trail",
    description:
      "Tracks authentication events, application reviews, invitation acceptances, and privilege-sensitive mutations.",
    icon: ShieldAlert,
  },
] as const;

export default function FeaturesPage() {
  return (
    <AppShell>
      <div className="space-y-12">
        <section className="max-w-3xl space-y-4">
          <Badge tone="brand">Platform Capabilities</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Every control needed to run communities safely at scale
          </h1>
          <p className="text-base leading-7 text-muted">
            Built cleanly around server-verified authorization, modular domain boundaries, and
            thoughtful resident onboarding.
          </p>
        </section>

        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Card key={cap.title} className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold text-foreground">{cap.title}</h2>
                <p className="text-sm leading-6 text-muted">{cap.description}</p>
              </Card>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}
