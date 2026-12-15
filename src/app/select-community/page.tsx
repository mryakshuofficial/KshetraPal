import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Badge } from "@/components/ui/Badge";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { getServerSessionSnapshot } from "@/services/tenant.service";
import { ROLE_LABELS } from "@/types/tenant";

export const metadata: Metadata = {
  title: "Select Community",
};

export default async function SelectCommunityPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/login?next=/select-community");
  }

  const active = session.data.memberships.filter((m) => m.status === "active");
  if (active.length === 0) {
    redirect(session.data.destination.path);
  }

  if (active.length === 1 && active[0]) {
    redirect(`/c/${active[0].communitySlug}/dashboard`);
  }

  return (
    <AuthCardShell
      title="Select a community"
      subtitle={`Signed in as ${session.data.user.email}. Choose which community portal to open.`}
      footer={
        <div className="flex justify-center">
          <LogoutButton variant="ghost" />
        </div>
      }
    >
      <div className="space-y-3">
        {active.map((membership) => (
          <Link
            key={membership.communityId}
            href={`/c/${membership.communitySlug}/dashboard`}
            className="flex items-center justify-between rounded-lg border border-border bg-background p-4 transition-colors hover:border-brand/50"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">{membership.communityName}</p>
              <Badge tone="brand">{ROLE_LABELS[membership.role]}</Badge>
            </div>
            <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </AuthCardShell>
  );
}
