import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  castPollVoteSchema,
  createMeetingSchema,
  createNoticeSchema,
  createPollSchema,
} from "@/schemas/operations";
import {
  createCommunityMeeting,
  createCommunityNotice,
  createCommunityPoll,
  submitPollVote,
} from "@/services/communication.service";

const communicationActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_notice"), payload: createNoticeSchema }),
  z.object({ action: z.literal("create_poll"), payload: createPollSchema }),
  z.object({ action: z.literal("cast_vote"), payload: castPollVoteSchema }),
  z.object({ action: z.literal("create_meeting"), payload: createMeetingSchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(
    request,
    "comm-communication",
    communicationActionSchema
  );
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "create_notice":
      return jsonFromServiceResult(
        await createCommunityNotice({ communitySlug, input: body.payload }),
        201
      );
    case "create_poll":
      return jsonFromServiceResult(
        await createCommunityPoll({ communitySlug, input: body.payload }),
        201
      );
    case "cast_vote":
      return jsonFromServiceResult(
        await submitPollVote({ communitySlug, input: body.payload }),
        201
      );
    case "create_meeting":
      return jsonFromServiceResult(
        await createCommunityMeeting({ communitySlug, input: body.payload }),
        201
      );
  }
}
