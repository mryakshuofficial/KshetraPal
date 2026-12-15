import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How KshetraPal OS protects community and resident data privacy.",
};

export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <Badge tone="brand">Legal &amp; Privacy</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Privacy Policy</h1>
        <Card className="space-y-5 text-sm leading-7 text-muted">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Tenant Data Isolation</h2>
            <p>
              KshetraPal OS separates each community into an isolated tenant boundary enforced by
              PostgreSQL Row Level Security and server-side membership checks. Resident records and
              community settings are accessible only to authorized members of that specific
              community.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              2. Authentication &amp; Verification
            </h2>
            <p>
              Account credentials, Google OAuth verification details, and invitation tokens are used
              strictly to authenticate identity, prevent duplicate accounts, and authorize community
              roles.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Owner Privacy Protection</h2>
            <p>
              Upcoming community modules such as Property Rental listings are designed to protect
              owner contact privacy until explicit verified enquiries are approved.
            </p>
          </section>
        </Card>
      </div>
    </AppShell>
  );
}
