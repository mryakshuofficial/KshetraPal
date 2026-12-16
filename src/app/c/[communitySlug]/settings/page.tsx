import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { SettingsGovernanceConsole } from "@/features/community/settings/SettingsGovernanceConsole";
import { getSettingsAnalyticsAndSustainability } from "@/services/settings-ai-analytics.service";

interface SettingsPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunitySettingsPage({ params }: SettingsPageProps) {
  const { communitySlug } = await params;
  const result = await getSettingsAnalyticsAndSustainability(communitySlug);
  if (!result.ok) {
    if (result.error.code === "UNAUTHORIZED") {
      redirect(`/login?next=${encodeURIComponent(`/c/${communitySlug}/settings`)}`);
    }
    return (
      <Alert tone="error" title="Settings & Analytics Unavailable">
        {result.error.message}
      </Alert>
    );
  }
  return <SettingsGovernanceConsole communitySlug={communitySlug} {...result.data} />;
}
