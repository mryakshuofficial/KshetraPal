import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { VerifyEmailPanel } from "@/features/auth/VerifyEmailPanel";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Verify Email",
  description: "Verify your email address to activate your KshetraPal OS account.",
};

interface VerifyEmailPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const session = await getServerSessionSnapshot();
  if (session.ok && session.data.user.emailVerified) {
    redirect(session.data.destination.path);
  }

  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : undefined;
  const status = typeof params.status === "string" ? params.status : "pending";
  const message = typeof params.message === "string" ? params.message : undefined;

  return (
    <AuthCardShell
      title="Check your inbox"
      subtitle="Email verification is required before signing in or onboarding a community."
      footer={
        <Link href="/register" className="font-medium text-brand hover:underline">
          Register with a different email
        </Link>
      }
    >
      <VerifyEmailPanel initialEmail={email} status={status} initialMessage={message} />
    </AuthCardShell>
  );
}
