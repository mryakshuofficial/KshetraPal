import Link from "next/link";
import { ArrowRight, Building2, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { siteConfig } from "@/config/site";

export function HeroSection() {
  return (
    <section className="border-b border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-24">
        <div className="kp-fade-up space-y-7 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">Multi-Tenant Community Platform</Badge>
            <Badge tone="accent">Invitation-Verified Access</Badge>
          </div>

          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-[0.18em] text-brand uppercase">
              {siteConfig.name}
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {siteConfig.tagline}
            </h1>
            <p className="max-w-2xl text-base leading-7 text-muted sm:text-lg">
              Unify committee governance, verified resident onboarding, property records, security
              workflows, and white-label community portals in one disciplined operating system.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/create-community"
              className={buttonClasses({ variant: "primary", size: "lg" })}
            >
              Create Community
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/login" className={buttonClasses({ variant: "secondary", size: "lg" })}>
              Sign In to Your Portal
            </Link>
          </div>

          <div className="grid gap-3 border-t border-border pt-6 text-xs text-muted sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>PostgreSQL Row Level Security</span>
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>Admin-Approved Resident Invites</span>
            </div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>White-Label Portal Architecture</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-lg border border-border bg-background p-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-xs font-medium text-muted">Architecture Blueprint</p>
                <p className="text-sm font-semibold text-foreground">
                  Isolated Community Workspace
                </p>
              </div>
              <span className="rounded-md bg-brand px-2.5 py-1 font-mono text-[11px] font-medium text-brand-foreground">
                /c/[slug]
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {[
                {
                  title: "Verified Identity & Role Matrix",
                  detail: "12 granular roles from Super Admin and Secretary to Resident & Guard.",
                },
                {
                  title: "Controlled Onboarding Pipeline",
                  detail: "Registration links, pending review queue, and email-matched invites.",
                },
                {
                  title: "Tenant-Scoped Brand Tokens",
                  detail:
                    "Per-community colors, logo, welcome copy, and custom subdomain readiness.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-md border border-border bg-surface p-3.5"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-muted">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
