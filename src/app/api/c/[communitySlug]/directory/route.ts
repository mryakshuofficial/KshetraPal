import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  createProfessionalContactRequestSchema,
  upsertProfessionalProfileSchema,
  verifyProfessionalProfileSchema,
} from "@/schemas/resident-experience";
import {
  sendProfessionalContactRequest,
  upsertProfessionalProfile,
  verifyProfessionalProfile,
} from "@/services/professional-directory.service";

const directoryActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("upsert_profile"), payload: upsertProfessionalProfileSchema }),
  z.object({ action: z.literal("verify_profile"), payload: verifyProfessionalProfileSchema }),
  z.object({
    action: z.literal("contact_request"),
    payload: createProfessionalContactRequestSchema,
  }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-directory", directoryActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "upsert_profile":
      return jsonFromServiceResult(
        await upsertProfessionalProfile({ communitySlug, input: body.payload })
      );
    case "verify_profile":
      return jsonFromServiceResult(
        await verifyProfessionalProfile({
          communitySlug,
          profileId: body.payload.profileId,
          verified: body.payload.verified,
        })
      );
    case "contact_request":
      return jsonFromServiceResult(
        await sendProfessionalContactRequest({ communitySlug, input: body.payload }),
        201
      );
  }
}
