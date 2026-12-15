import type { Metadata } from "next";
import Link from "next/link";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { ForgotPasswordForm } from "@/features/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Request a secure password reset link for your KshetraPal OS account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthCardShell
      title="Reset your password"
      subtitle="Enter the email associated with your verified community account to receive a recovery link."
      footer={
        <Link href="/login" className="font-medium text-brand hover:underline">
          Back to Sign In
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCardShell>
  );
}
