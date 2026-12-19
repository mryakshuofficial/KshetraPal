import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Access Denied",
};

export default async function NoAccessPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/login");
  }

  return (
    <AuthCardShell
      title="Access Denied (403)"
      subtitle="You do not currently have permission to open this community workspace."
      footer={
        <div className="flex justify-center">
          <LogoutButton variant="ghost" />
        </div>
      }
    >
      <div className="space-y-4">
        <Alert tone="warning" title="Missing Community Membership">
          Signed in as <span className="font-mono">{session.data.user.email}</span>. Ask your
          community administrator for an invitation link, or return to your personal account to
          check your applications.
        </Alert>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/account"
            className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
          >
            Go to My Account
          </Link>
          <Link
            href="/create-community"
            className={buttonClasses({ variant: "primary", size: "md", className: "flex-1" })}
          >
            Create Community
          </Link>
        </div>
      </div>
    </AuthCardShell>
  );
}
