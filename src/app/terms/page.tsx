import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms governing use of KshetraPal OS community portals and onboarding workflows.",
};

export default function TermsPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <Badge tone="brand">Legal &amp; Governance</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Terms of Service</h1>
        <Card className="space-y-5 text-sm leading-7 text-muted">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              1. Controlled Community Access
            </h2>
            <p>
              Community portals on KshetraPal OS operate strictly by verified onboarding and
              invitation. Submitting a community creation application or resident access request
              does not automatically grant administrative privileges or active portal access.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              2. Acceptable Use &amp; Roles
            </h2>
            <p>
              Users must access only the communities and permissions assigned to their verified
              membership. Attempts to bypass tenant boundaries, forge invitations, or elevate roles
              violate platform security rules and result in immediate revocation.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Platform Availability</h2>
            <p>
              Community administrators remain responsible for verifying member accuracy and local
              society governance compliance within their portals.
            </p>
          </section>
        </Card>
      </div>
    </AppShell>
  );
}
