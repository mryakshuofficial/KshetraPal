import type { Metadata } from "next";
import { LoginFormPanel } from "@/features/auth/LoginFormPanel";
import { LoginShowcasePanel } from "@/features/auth/LoginShowcasePanel";
import { sanitizeRedirectPath } from "@/lib/security/redirect";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your KshetraPal OS community portal.",
};

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const rawMessage = typeof params.message === "string" ? params.message : undefined;
  const resetSuccess = params.reset === "success";
  const safeNext = rawNext ? sanitizeRedirectPath(rawNext, "/") : undefined;

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <LoginShowcasePanel />
      <LoginFormPanel nextPath={safeNext} initialError={rawMessage} resetSuccess={resetSuccess} />
    </main>
  );
}
