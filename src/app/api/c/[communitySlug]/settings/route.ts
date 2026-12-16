import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import { settingsBrandingActionSchema } from "@/schemas/phase08-10";
import {
  exportMemberPersonalData,
  getSettingsAnalyticsAndSustainability,
  performSettingsOrGovernanceAction,
} from "@/services/settings-ai-analytics.service";

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(request: Request, { params }: RouteProps) {
  const { communitySlug } = await params;
  const { searchParams } = new URL(request.url);
  if (searchParams.get("export") === "personal") {
    return jsonFromServiceResult(await exportMemberPersonalData(communitySlug), 200);
  }
  return jsonFromServiceResult(await getSettingsAnalyticsAndSustainability(communitySlug), 200);
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(
    request,
    "community-settings",
    settingsBrandingActionSchema,
    30
  );
  if (!validated.ok) return validated.response;
  const { communitySlug } = await params;
  return jsonFromServiceResult(
    await performSettingsOrGovernanceAction({ communitySlug, input: validated.data }),
    200
  );
}
