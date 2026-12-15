import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { ActivateInvitationForm } from "@/features/onboarding/ActivateInvitationForm";
import { ResidentAccessForm } from "@/features/onboarding/ResidentAccessForm";
import { lookupInvitationByToken } from "@/services/onboarding-server.service";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Resident Registration & Activation",
  description: "Controlled community access requests and invitation activation on KshetraPal OS.",
};

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const registrationCode = typeof params.code === "string" ? params.code.trim() : "";
  const inviteToken = typeof params.token === "string" ? params.token.trim() : "";

  if (inviteToken) {
    const [inviteResult, sessionResult] = await Promise.all([
      lookupInvitationByToken(inviteToken),
      getServerSessionSnapshot(),
    ]);

    return (
      <AuthCardShell
        title="Activate your invitation"
        subtitle="Verify your invited email address to join your community portal."
        footer={
          <Link href="/login" className="font-medium text-brand hover:underline">
            Already active? Sign In
          </Link>
        }
      >
        {inviteResult.ok ? (
          <ActivateInvitationForm
            token={inviteToken}
            invitation={inviteResult.data}
            signedInEmail={sessionResult.ok ? sessionResult.data.user.email : undefined}
          />
        ) : (
          <Alert tone="error" title="Invitation Unavailable">
            {inviteResult.error.message}
          </Alert>
        )}
      </AuthCardShell>
    );
  }

  if (registrationCode) {
    return (
      <AuthCardShell
        title="Request Community Access"
        subtitle="Submit your household and property unit details for administrator review."
        footer={
          <Link href="/login" className="font-medium text-brand hover:underline">
            Already have an active account? Sign In
          </Link>
        }
      >
        <ResidentAccessForm registrationCode={registrationCode} />
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Invitation-Only Onboarding"
      subtitle="KshetraPal OS does not permit open self-registration into private communities."
      footer={
        <Link href="/login" className="font-medium text-brand hover:underline">
          Back to Sign In
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-background p-4 text-xs leading-6 text-muted">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            How residents join a community
          </p>
          <ol className="mt-2 list-inside list-decimal space-y-1">
            <li>Open the community registration link shared by your committee admin.</li>
            <li>Submit your property unit &amp; household verification details.</li>
            <li>Once approved, activate access from your invitation email.</li>
          </ol>
        </div>

        <div className="flex flex-col gap-2.5">
          <Link
            href="/create-community"
            className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
          >
            Apply to Create a New Community
          </Link>
          <Link
            href="/login"
            className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
          >
            Sign In with Existing Account
          </Link>
        </div>
      </div>
    </AuthCardShell>
  );
}
