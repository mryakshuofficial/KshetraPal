import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Users, Workflow } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "About",
  description: "Learn how KshetraPal OS structures modern multi-tenant community management.",
};

const PRINCIPLES = [
  {
    title: "Trust by Architecture",
    body: "Every tenant boundary is enforced at the database layer through Supabase Row Level Security and verified server contexts—not surface UI checks.",
    icon: ShieldCheck,
  },
  {
    title: "Built for Real Committees",
    body: "Roles mirror how societies, apartments, townships, and associations actually govern: Owners, Secretaries, Chairmen, Treasurers, Staff, Guards, and Residents.",
    icon: Users,
  },
  {
    title: "Controlled Onboarding",
    body: "Communities control who enters their portal through admin-generated registration links, household verification, and expiring invitations.",
    icon: Workflow,
  },
] as const;

export default function AboutPage() {
  return (
    <AppShell>
      <div className="space-y-12">
        <section className="max-w-3xl space-y-4">
          <Badge tone="brand">About KshetraPal OS</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Purpose-built software for structured, transparent communities
          </h1>
          <p className="text-base leading-7 text-muted">
            KshetraPal OS is engineered as a modular, white-label operating system so managing
            committees, property managers, and residents share one reliable workspace without
            compromising tenant isolation or privacy.
          </p>
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">{item.title}</h2>
                <p className="text-sm leading-6 text-muted">{item.body}</p>
              </Card>
            );
          })}
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-8 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-foreground">Ready to onboard?</h2>
            <p className="text-sm text-muted">
              Submit a community application for review by the KshetraPal team.
            </p>
          </div>
          <Link
            href="/create-community"
            className={buttonClasses({ variant: "primary", size: "md" })}
          >
            Create Community
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
