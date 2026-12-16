import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import { documentsAssetsActionSchema } from "@/schemas/phase08-10";
import {
  getDocumentsAndAssetsOverview,
  performDocumentsAssetsAction,
} from "@/services/documents-assets.service";

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(_request: Request, { params }: RouteProps) {
  const { communitySlug } = await params;
  return jsonFromServiceResult(await getDocumentsAndAssetsOverview(communitySlug), 200);
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(
    request,
    "documents-assets",
    documentsAssetsActionSchema,
    30
  );
  if (!validated.ok) return validated.response;
  const { communitySlug } = await params;
  return jsonFromServiceResult(
    await performDocumentsAssetsAction({ communitySlug, input: validated.data }),
    200
  );
}
