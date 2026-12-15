import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "No Active Community Access",
};

export default async function NoAccessPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/login");
  }

  return (
    <AuthCardShell
      title="No Active Community Membership"
      subtitle="Your account does not currently hold an active membership for a community portal."
      footer={
        <div className="flex justify-center">
          <LogoutButton variant="ghost" />
        </div>
      }
    >
      <div className="space-y-4">
        <Alert tone="info" title="Invitation Required">
          Signed in as <span className="font-mono">{session.data.user.email}</span>. Ask your
          community administrator for an invitation or registration link, or apply to create a new
          community.
        </Alert>

        <div className="flex flex-col gap-2.5">
          <Link
            href="/register"
            className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
          >
            How Resident Onboarding Works
          </Link>
          <Link
            href="/create-community"
            className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
          >
            Apply to Create a Community
          </Link>
        </div>
      </div>
    </AuthCardShell>
  );
}
