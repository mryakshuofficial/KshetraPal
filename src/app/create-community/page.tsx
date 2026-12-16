import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { CreateCommunityForm } from "@/features/onboarding/CreateCommunityForm";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Create Community",
  description: "Apply to onboard a new community onto KshetraPal OS.",
};

export default async function CreateCommunityPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    if (session.error.code === "FORBIDDEN") {
      redirect("/verify-email");
    }
    redirect("/login?next=/create-community");
  }

  return (
    <AppShell>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Badge tone="accent">Verified Applicant Onboarding</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Apply to onboard your community
          </h1>
          <p className="text-sm leading-6 text-muted sm:text-base">
            Applications are linked strictly to your verified account (
            <span className="font-mono text-foreground">{session.data.user.email}</span>). All
            submissions enter a pending Super Admin review queue.
          </p>

          <Card className="space-y-3 bg-surface">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>What happens next?</span>
            </div>
            <ol className="list-inside list-decimal space-y-2 text-xs leading-5 text-muted">
              <li>Your application is recorded in pending status on your Personal Dashboard.</li>
              <li>Super Admin verifies committee authorization and community details.</li>
              <li>Once approved, your community portal and owner access are activated.</li>
            </ol>
          </Card>
        </div>

        <Card className="lg:col-span-7">
          <CreateCommunityForm
            verifiedEmail={session.data.user.email}
            verifiedName={session.data.user.fullName ?? ""}
          />
        </Card>
      </div>
    </AppShell>
  );
}
