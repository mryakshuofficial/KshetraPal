import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Set a new password for your KshetraPal OS account.",
};

export default async function ResetPasswordPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/login?next=/reset-password");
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
