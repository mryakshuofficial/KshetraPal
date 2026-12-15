import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Solutions",
  description:
    "Solutions for residential societies, apartments, townships, colonies, villages, and commercial complexes.",
};

const SOLUTIONS = [
  {
    title: "Housing Societies & Apartments",
    detail:
      "Verify flat owners, tenants, and family members under committee oversight with clear Secretary, Chairman, and Treasurer governance.",
  },
  {
    title: "Townships & Gated Colonies",
    detail:
      "Coordinate multi-block residential clusters, gate security roles, maintenance staff, and verified vendor access in one unified tenant.",
  },
  {
    title: "Villages & Civic Collectives",
    detail:
      "Provide structured digital records, notice distribution, and member verification tailored for village and regional communities.",
  },
  {
    title: "Residential Buildings & Commercial Communities",
    detail:
      "Manage office suites, service providers, facility announcements, and upcoming rental, lost-and-found, and neighbor-sharing workflows.",
  },
] as const;

export default function SolutionsPage() {
  return (
    <AppShell>
      <div className="space-y-12">
        <section className="max-w-3xl space-y-4">
          <Badge tone="accent">Community Solutions</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Designed for diverse community structures
          </h1>
          <p className="text-base leading-7 text-muted">
            Whether governing a 24-unit residential building or a multi-sector township, KshetraPal
            OS adapts roles, branding, and workflows to match your structure.
          </p>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          {SOLUTIONS.map((sol) => (
            <Card key={sol.title} className="space-y-2.5">
              <h2 className="text-lg font-semibold text-foreground">{sol.title}</h2>
              <p className="text-sm leading-6 text-muted">{sol.detail}</p>
            </Card>
          ))}
        </section>

        <section className="rounded-lg border border-border bg-surface p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-foreground">
                Apply to launch your community portal
              </h2>
              <p className="text-sm text-muted">
                Every application is reviewed before provisioning to protect platform integrity.
              </p>
            </div>
            <Link
              href="/create-community"
              className={buttonClasses({ variant: "accent", size: "md" })}
            >
              Apply Now
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
