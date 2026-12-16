import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  createEvChargingBookingSchema,
  createParkingSlotSchema,
  logVehicleEntrySchema,
  registerVehicleSchema,
  reportParkingViolationSchema,
  requestParkingTransferSchema,
  reviewParkingTransferSchema,
} from "@/schemas/resident-experience";
import {
  bookEvChargingSlot,
  createParkingSlot,
  logVehicleEntry,
  registerVehicle,
  reportParkingViolation,
  requestParkingTransfer,
  reviewParkingTransfer,
} from "@/services/vehicles-parking.service";

const vehiclesActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("register_vehicle"), payload: registerVehicleSchema }),
  z.object({ action: z.literal("create_slot"), payload: createParkingSlotSchema }),
  z.object({ action: z.literal("request_transfer"), payload: requestParkingTransferSchema }),
  z.object({ action: z.literal("review_transfer"), payload: reviewParkingTransferSchema }),
  z.object({ action: z.literal("report_violation"), payload: reportParkingViolationSchema }),
  z.object({ action: z.literal("log_entry"), payload: logVehicleEntrySchema }),
  z.object({ action: z.literal("book_ev"), payload: createEvChargingBookingSchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-vehicles", vehiclesActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "register_vehicle":
      return jsonFromServiceResult(
        await registerVehicle({ communitySlug, input: body.payload }),
        201
      );
    case "create_slot":
      return jsonFromServiceResult(
        await createParkingSlot({ communitySlug, input: body.payload }),
        201
      );
    case "request_transfer":
      return jsonFromServiceResult(
        await requestParkingTransfer({ communitySlug, input: body.payload }),
        201
      );
    case "review_transfer":
      return jsonFromServiceResult(
        await reviewParkingTransfer({ communitySlug, input: body.payload })
      );
    case "report_violation":
      return jsonFromServiceResult(
        await reportParkingViolation({ communitySlug, input: body.payload }),
        201
      );
    case "log_entry":
      return jsonFromServiceResult(
        await logVehicleEntry({ communitySlug, input: body.payload }),
        201
      );
    case "book_ev":
      return jsonFromServiceResult(
        await bookEvChargingSlot({ communitySlug, input: body.payload }),
        201
      );
  }
}
