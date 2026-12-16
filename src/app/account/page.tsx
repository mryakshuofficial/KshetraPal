import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AccountDashboardConsole } from "@/features/account/AccountDashboardConsole";
import { getPersonalAccountOverview } from "@/services/account.service";

export const metadata: Metadata = {
  title: "Personal Account Dashboard",
  description: "Manage your community onboarding applications, invitations, and account settings.",
};

export default async function AccountDashboardPage() {
  const overview = await getPersonalAccountOverview();
  if (!overview.ok) {
    if (overview.error.code === "FORBIDDEN") {
      redirect("/verify-email");
    }
    redirect("/login?next=/account");
  }

  return (
    <AppShell>
      <AccountDashboardConsole data={overview.data} />
    </AppShell>
  );
}
