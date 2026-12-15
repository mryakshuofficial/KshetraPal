import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Access Pending",
};

export default async function PendingAccessPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/login");
  }

  if (session.data.destination.kind !== "pending_access") {
    redirect(session.data.destination.path);
  }

  return (
    <AuthCardShell
      title="Membership Pending Verification"
      subtitle="Your account is verified, and your community membership is awaiting administrator activation."
      footer={
        <div className="flex justify-center">
          <LogoutButton variant="secondary" />
        </div>
      }
    >
      <Alert tone="warning" title="Awaiting Approval">
        Signed in as <span className="font-mono">{session.data.user.email}</span>. You will gain
        portal access as soon as your community administrator activates your membership.
      </Alert>
    </AuthCardShell>
  );
}
