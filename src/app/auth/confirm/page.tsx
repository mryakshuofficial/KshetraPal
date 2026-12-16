import type { Metadata } from "next";
import Link from "next/link";
import { AuthCardShell } from "@/features/auth/AuthCardShell";
import { AuthConfirmClient } from "@/features/auth/AuthConfirmClient";

export const metadata: Metadata = {
  title: "Confirm Authentication",
  description: "Completes email verification or invitation authentication securely.",
};

export default function AuthConfirmPage() {
  return (
    <AuthCardShell
      title="Completing verification"
      subtitle="Please wait while KshetraPal OS validates your verified authentication link."
      footer={
        <Link href="/login" className="font-medium text-brand hover:underline">
          Back to Sign In
        </Link>
      }
    >
      <AuthConfirmClient />
    </AuthCardShell>
  );
}
