import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import { gateSyncBatchSchema } from "@/schemas/phase08-10";
import {
  getAdvancedSecurityOverview,
  recordPatrolOrHandover,
  syncOfflineGateEvents,
} from "@/services/security-gate-advanced.service";

const advActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync_offline_batch"), payload: gateSyncBatchSchema }),
  z.object({
    action: z.literal("log_patrol"),
    payload: z.object({
      checkpointName: z.string().trim().min(2).max(100),
      patrolStatus: z.enum(["clear", "issue_flagged"]).default("clear"),
      notes: z.string().trim().max(400).optional(),
    }),
  }),
  z.object({
    action: z.literal("log_handover"),
    payload: z.object({
      gateName: z.string().trim().min(2).max(80),
      incomingGuardName: z.string().trim().min(2).max(100),
      keysHandedOver: z.string().trim().max(200).optional(),
      pendingIncidentsSummary: z.string().trim().max(400).optional(),
    }),
  }),
  z.object({
    action: z.literal("ack_handover"),
    payload: z.object({ handoverId: z.string().uuid() }),
  }),
]);

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(_request: Request, { params }: RouteProps) {
  const { communitySlug } = await params;
  return jsonFromServiceResult(await getAdvancedSecurityOverview(communitySlug), 200);
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(request, "security-adv", advActionSchema, 60);
  if (!validated.ok) return validated.response;
  const { communitySlug } = await params;
  const req = validated.data;

  if (req.action === "sync_offline_batch") {
    return jsonFromServiceResult(
      await syncOfflineGateEvents({ communitySlug, input: req.payload }),
      200
    );
  }
  const modeMap = {
    log_patrol: "patrol",
    log_handover: "handover",
    ack_handover: "ack_handover",
  } as const;
  return jsonFromServiceResult(
    await recordPatrolOrHandover({
      communitySlug,
      mode: modeMap[req.action],
      payload: req.payload as Record<string, unknown>,
    }),
    200
  );
}
