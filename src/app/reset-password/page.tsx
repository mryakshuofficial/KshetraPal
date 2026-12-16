import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Set a new password for your KshetraPal OS account.",
};

interface ResetPasswordPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const expiredError = params.error === "expired";

  if (expiredError) {
    return (
      <AuthCardShell
        title="Recovery link expired"
        subtitle="Password reset links are valid for a limited time and single use."
        footer={
          <Link href="/login" className="font-medium text-brand hover:underline">
            Return to Sign In
          </Link>
        }
      >
        <div className="space-y-4">
          <Alert tone="warning" title="Expired or Invalid Reset Link">
            Please request a fresh password reset link below to continue.
          </Alert>
          <Link
            href="/forgot-password"
            className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
          >
            Request New Reset Link
          </Link>
        </div>
      </AuthCardShell>
    );
  }

  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/forgot-password");
  }

  return (
    <AuthCardShell
      title="Set a new password"
      subtitle="Choose a strong password for your KshetraPal OS account."
    >
      <ResetPasswordForm />
    </AuthCardShell>
  );
}
