import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { DocumentsAssetsConsole } from "@/features/community/documents/DocumentsAssetsConsole";
import { getDocumentsAndAssetsOverview } from "@/services/documents-assets.service";

interface DocumentsPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityDocumentsPage({ params }: DocumentsPageProps) {
  const { communitySlug } = await params;
  const result = await getDocumentsAndAssetsOverview(communitySlug);
  if (!result.ok) {
    if (result.error.code === "UNAUTHORIZED") {
      redirect(`/login?next=${encodeURIComponent(`/c/${communitySlug}/documents`)}`);
    }
    return (
      <Alert tone="error" title="Documents & Assets Unavailable">
        {result.error.message}
      </Alert>
    );
  }
  return <DocumentsAssetsConsole communitySlug={communitySlug} {...result.data} />;
}
