import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  complaintFeedbackSchema,
  createComplaintSchema,
  updateComplaintWorkflowSchema,
} from "@/schemas/operations";
import {
  submitComplaint,
  submitComplaintFeedback,
  updateComplaintWorkflow,
} from "@/services/complaints.service";

const complaintActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), payload: createComplaintSchema }),
  z.object({ action: z.literal("workflow"), payload: updateComplaintWorkflowSchema }),
  z.object({ action: z.literal("feedback"), payload: complaintFeedbackSchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-complaints", complaintActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "create":
      return jsonFromServiceResult(
        await submitComplaint({ communitySlug, input: body.payload }),
        201
      );
    case "workflow":
      return jsonFromServiceResult(
        await updateComplaintWorkflow({ communitySlug, input: body.payload })
      );
    case "feedback":
      return jsonFromServiceResult(
        await submitComplaintFeedback({ communitySlug, input: body.payload })
      );
  }
}
