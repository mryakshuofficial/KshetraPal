import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { CreateAccountForm } from "@/features/auth/CreateAccountForm";
import { ActivateInvitationForm } from "@/features/onboarding/ActivateInvitationForm";
import { ResidentAccessForm } from "@/features/onboarding/ResidentAccessForm";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { lookupInvitationByToken } from "@/services/onboarding-server.service";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Create Account & Onboarding",
  description: "Register your verified KshetraPal OS account or complete a community invitation.",
};

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const registrationCode = typeof params.code === "string" ? params.code.trim() : "";
  const inviteToken = typeof params.token === "string" ? params.token.trim() : "";
  const nextPath =
    typeof params.next === "string" ? sanitizeRedirectPath(params.next, "/account") : "/account";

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
      title="Create your account"
      subtitle="Sign up with a verified email or Google to onboard a community or join with an invitation."
      footer={
        <div className="space-y-1">
          <p>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      }
    >
      <CreateAccountForm nextPath={nextPath} />
    </AuthCardShell>
  );
}
