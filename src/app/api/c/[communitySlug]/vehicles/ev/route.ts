import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  completeEvChargingSession,
  createEvStation,
  getEvStationsAndQueue,
} from "@/services/ev-charging-advanced.service";

const evActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_station"),
    payload: z.object({
      stationCode: z.string().trim().min(2).max(40),
      locationZone: z.string().trim().min(2).max(100),
      connectorType: z.string().trim().min(2).max(60).default("Type-2 AC"),
      powerKw: z.coerce.number().min(1).max(350).default(7.4),
      ratePerKwh: z.coerce.number().min(0).max(200).default(12),
      idleFeePerHour: z.coerce.number().min(0).max(1000).default(50),
    }),
  }),
  z.object({
    action: z.literal("complete_session"),
    payload: z.object({
      bookingId: z.string().uuid(),
      kwhConsumed: z.coerce.number().min(0).max(500),
      idleMinutes: z.coerce.number().int().min(0).max(1440).default(0),
    }),
  }),
]);

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(_request: Request, { params }: RouteProps) {
  const { communitySlug } = await params;
  return jsonFromServiceResult(await getEvStationsAndQueue(communitySlug), 200);
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(request, "ev-charging", evActionSchema, 30);
  if (!validated.ok) return validated.response;
  const { communitySlug } = await params;
  const req = validated.data;

  if (req.action === "create_station") {
    return jsonFromServiceResult(await createEvStation({ communitySlug, ...req.payload }), 201);
  }

  return jsonFromServiceResult(
    await completeEvChargingSession({ communitySlug, ...req.payload }),
    200
  );
}
