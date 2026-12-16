import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  createAmenityBookingSchema,
  createAmenitySchema,
  createCommunityEventSchema,
  decideAmenityBookingSchema,
  registerForEventSchema,
  updateEventExpenseSchema,
} from "@/schemas/resident-experience";
import {
  createAmenity,
  createAmenityBooking,
  createCommunityEvent,
  decideAmenityBooking,
  registerForCommunityEvent,
  updateEventExpenses,
} from "@/services/amenities-events.service";

const amenitiesActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_amenity"), payload: createAmenitySchema }),
  z.object({ action: z.literal("book_amenity"), payload: createAmenityBookingSchema }),
  z.object({ action: z.literal("decide_booking"), payload: decideAmenityBookingSchema }),
  z.object({ action: z.literal("create_event"), payload: createCommunityEventSchema }),
  z.object({ action: z.literal("update_event_expense"), payload: updateEventExpenseSchema }),
  z.object({ action: z.literal("register_event"), payload: registerForEventSchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-amenities", amenitiesActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "create_amenity":
      return jsonFromServiceResult(
        await createAmenity({ communitySlug, input: body.payload }),
        201
      );
    case "book_amenity":
      return jsonFromServiceResult(
        await createAmenityBooking({ communitySlug, input: body.payload }),
        201
      );
    case "decide_booking":
      return jsonFromServiceResult(
        await decideAmenityBooking({ communitySlug, input: body.payload })
      );
    case "create_event":
      return jsonFromServiceResult(
        await createCommunityEvent({ communitySlug, input: body.payload }),
        201
      );
    case "update_event_expense":
      return jsonFromServiceResult(
        await updateEventExpenses({ communitySlug, input: body.payload })
      );
    case "register_event":
      return jsonFromServiceResult(
        await registerForCommunityEvent({ communitySlug, input: body.payload }),
        201
      );
  }
}
