import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { FinanceConsole } from "@/features/community/finance/FinanceConsole";
import { getFinanceOverview } from "@/services/finance.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityFinancePageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityFinancePage({ params }: CommunityFinancePageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const finance = await getFinanceOverview(communitySlug);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Finance &amp; Maintenance Billing
        </h2>
        <p className="text-sm text-muted">
          Track monthly maintenance dues, payment receipts, expenses, budgets, and adjustments.
        </p>
      </div>

      {!finance.ok ? (
        <Alert
          tone={finance.error.code === "FORBIDDEN" ? "warning" : "error"}
          title={
            finance.error.code === "FORBIDDEN" ? "Access Restricted" : "Could Not Load Finance"
          }
        >
          {finance.error.message}
        </Alert>
      ) : (
        <FinanceConsole communitySlug={portal.data.context.communitySlug} data={finance.data} />
      )}
    </div>
  );
}
