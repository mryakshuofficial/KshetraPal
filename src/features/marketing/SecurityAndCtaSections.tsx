import Link from "next/link";
import { ArrowRight, Bot, FileCheck2, LockKeyhole, UserCheck } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const MANAGEMENT_BENEFITS = [
  "Clear accountability across committee office-bearers and operational staff.",
  "Verified unit-to-member linkage eliminating unauthorized portal registrations.",
  "Audit trails on approvals, role changes, and community configuration updates.",
  "Consistent mobile and desktop portal access for residents, tenants, and families.",
] as const;

export function SecurityAndCtaSections() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <Card className="space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-brand uppercase">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Management Benefits</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Calm governance for committees, clarity for residents
            </h2>
            <ul className="space-y-3 text-sm text-muted">
              {MANAGEMENT_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="leading-6">{benefit}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-5 bg-brand text-brand-foreground">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-accent-soft uppercase">
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              <span>Security & Resident Experience</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Strict tenant boundaries built into every query
            </h2>
            <p className="text-sm leading-6 text-brand-foreground/85">
              Client browsers never determine role or community access. Every session is validated
              server-side through Supabase Auth and PostgreSQL Row Level Security before loading
              community data or branding.
            </p>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <div className="rounded-md border border-white/15 bg-white/5 p-3.5">
                <FileCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold">Email-Matched Invitations</p>
                <p className="mt-1 text-xs text-brand-foreground/75">
                  Expiring single-purpose invites prevent account hijacking or role elevation.
                </p>
              </div>
              <div className="rounded-md border border-white/15 bg-white/5 p-3.5">
                <Bot className="h-4 w-4 text-accent" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold">AI & Workflow Automation</p>
                <p className="mt-1 text-xs text-brand-foreground/75">
                  Architecture ready for structured request triage, reminders, and notice summaries
                  with human approval gates.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <section className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-background p-8 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wider text-accent uppercase">
                Get Started
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Bring structured operations to your community
              </h2>
              <p className="text-sm leading-6 text-muted">
                Submit a community onboarding application for review, or sign in if your committee
                has already issued your portal invitation.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/create-community"
                className={buttonClasses({ variant: "accent", size: "lg" })}
              >
                Create Community
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/contact" className={buttonClasses({ variant: "secondary", size: "lg" })}>
                Talk to Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
