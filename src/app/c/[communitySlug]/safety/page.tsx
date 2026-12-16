import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { SafetyConsole } from "@/features/community/safety/SafetyConsole";
import { getSafetyHubOverview } from "@/services/safety-sos.service";

interface SafetyPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunitySafetyPage({ params }: SafetyPageProps) {
  const { communitySlug } = await params;
  const result = await getSafetyHubOverview(communitySlug);
  if (!result.ok) {
    if (result.error.code === "UNAUTHORIZED") {
      redirect(`/login?next=${encodeURIComponent(`/c/${communitySlug}/safety`)}`);
    }
    return (
      <Alert tone="error" title="Safety Console Unavailable">
        {result.error.message}
      </Alert>
    );
  }
  return <SafetyConsole communitySlug={communitySlug} data={result.data} />;
}
