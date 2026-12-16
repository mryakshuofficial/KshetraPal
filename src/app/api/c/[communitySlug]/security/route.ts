import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  createDeliverySchema,
  createDomesticHelpSchema,
  createGuestPassSchema,
  createIncidentSchema,
  createVisitorSchema,
  verifyGuestPassSchema,
  visitorActionSchema,
} from "@/schemas/operations";
import {
  createSecurityIncident,
  createVisitorEntry,
  issueGuestPass,
  logDeliveryEntry,
  registerDomesticHelp,
  revokeGuestPass,
  updateVisitorGateState,
  verifyAndConsumeGuestPass,
} from "@/services/security-gate.service";

const securityActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_visitor"), payload: createVisitorSchema }),
  z.object({ action: z.literal("visitor_action"), payload: visitorActionSchema }),
  z.object({ action: z.literal("create_pass"), payload: createGuestPassSchema }),
  z.object({ action: z.literal("verify_pass"), payload: verifyGuestPassSchema }),
  z.object({ action: z.literal("revoke_pass"), payload: z.object({ passId: z.string().uuid() }) }),
  z.object({ action: z.literal("log_delivery"), payload: createDeliverySchema }),
  z.object({ action: z.literal("register_help"), payload: createDomesticHelpSchema }),
  z.object({ action: z.literal("create_incident"), payload: createIncidentSchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-security", securityActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "create_visitor":
      return jsonFromServiceResult(
        await createVisitorEntry({ communitySlug, input: body.payload }),
        201
      );
    case "visitor_action":
      return jsonFromServiceResult(
        await updateVisitorGateState({
          communitySlug,
          visitorId: body.payload.visitorId,
          action: body.payload.action,
        })
      );
    case "create_pass":
      return jsonFromServiceResult(
        await issueGuestPass({ communitySlug, input: body.payload }),
        201
      );
    case "verify_pass":
      return jsonFromServiceResult(
        await verifyAndConsumeGuestPass({
          communitySlug,
          rawToken: body.payload.rawToken,
        })
      );
    case "revoke_pass":
      return jsonFromServiceResult(
        await revokeGuestPass({ communitySlug, passId: body.payload.passId })
      );
    case "log_delivery":
      return jsonFromServiceResult(
        await logDeliveryEntry({ communitySlug, input: body.payload }),
        201
      );
    case "register_help":
      return jsonFromServiceResult(
        await registerDomesticHelp({ communitySlug, input: body.payload }),
        201
      );
    case "create_incident":
      return jsonFromServiceResult(
        await createSecurityIncident({ communitySlug, input: body.payload }),
        201
      );
  }
}
