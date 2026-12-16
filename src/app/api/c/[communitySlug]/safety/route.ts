import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import { sosActionSchema } from "@/schemas/phase08-10";
import { getSafetyHubOverview, performSafetyAction } from "@/services/safety-sos.service";

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(_request: Request, { params }: RouteProps) {
  const { communitySlug } = await params;
  return jsonFromServiceResult(await getSafetyHubOverview(communitySlug), 200);
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(request, "safety-sos", sosActionSchema, 50);
  if (!validated.ok) return validated.response;
  const { communitySlug } = await params;
  return jsonFromServiceResult(
    await performSafetyAction({ communitySlug, input: validated.data }),
    200
  );
}
