import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { MarketplaceConsole } from "@/features/community/marketplace/MarketplaceConsole";
import { getMarketplaceHubData } from "@/services/marketplace.service";

interface MarketplacePageProps {
  params: Promise<{ communitySlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CommunityMarketplacePage({
  params,
  searchParams,
}: MarketplacePageProps) {
  const [{ communitySlug }, query] = await Promise.all([params, searchParams]);
  const result = await getMarketplaceHubData(communitySlug);

  if (!result.ok) {
    if (result.error.code === "UNAUTHORIZED") {
      redirect(`/login?next=${encodeURIComponent(`/c/${communitySlug}/marketplace`)}`);
    }
    return (
      <Alert tone="error" title="Marketplace Unavailable">
        {result.error.message}
      </Alert>
    );
  }

  const initialSection = typeof query.section === "string" ? query.section : "all";
  const initialQuery = typeof query.q === "string" ? query.q : "";

  return (
    <MarketplaceConsole
      communitySlug={communitySlug}
      initialSection={initialSection}
      initialQuery={initialQuery}
      data={result.data}
    />
  );
}
