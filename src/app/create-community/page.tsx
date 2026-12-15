import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { CreateCommunityForm } from "@/features/onboarding/CreateCommunityForm";

export const metadata: Metadata = {
  title: "Create Community",
  description: "Apply to onboard a new community onto KshetraPal OS.",
};

export default function CreateCommunityPage() {
  return (
    <AppShell>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Badge tone="accent">Controlled Provisioning</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Apply to onboard your community
          </h1>
          <p className="text-sm leading-6 text-muted sm:text-base">
            Submit your community details for verification. All community applications enter a
            pending review queue—super-admin or community-admin roles are never auto-assigned from
            public forms.
          </p>

          <Card className="space-y-3 bg-surface">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>What happens next?</span>
            </div>
            <ol className="list-inside list-decimal space-y-2 text-xs leading-5 text-muted">
              <li>Your application is recorded in pending status.</li>
              <li>Platform reviewers verify committee authorization and property details.</li>
              <li>Once approved, your isolated community portal and owner invite are issued.</li>
            </ol>
          </Card>
        </div>

        <Card className="lg:col-span-7">
          <CreateCommunityForm />
        </Card>
      </div>
    </AppShell>
  );
}
