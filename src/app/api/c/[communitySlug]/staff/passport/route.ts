import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  issueStaffPassport,
  listCommunityStaffPassports,
  submitPassportDispute,
  togglePassportExternalConsent,
  verifyExternalStaffPassport,
} from "@/services/staff-passport.service";

const passportActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("issue_passport"),
    payload: z.object({
      staffId: z.string().uuid().optional().or(z.literal("")),
      fullName: z.string().trim().min(2).max(120),
      designation: z.string().trim().min(2).max(80),
      policeVerificationStatus: z
        .enum(["not_submitted", "pending", "verified", "expired"])
        .default("pending"),
      userId: z.string().uuid().optional().or(z.literal("")),
    }),
  }),
  z.object({
    action: z.literal("toggle_consent"),
    payload: z.object({
      passportId: z.string().uuid(),
      consent: z.boolean(),
    }),
  }),
  z.object({
    action: z.literal("verify_external"),
    payload: z.object({
      passportCode: z.string().trim().min(4).max(40),
    }),
  }),
  z.object({
    action: z.literal("submit_dispute"),
    payload: z.object({
      passportId: z.string().uuid(),
      requestType: z.enum(["correction", "dispute", "reference_verification"]),
      details: z.string().trim().min(6).max(500),
    }),
  }),
]);

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(_request: Request, { params }: RouteProps) {
  const { communitySlug } = await params;
  return jsonFromServiceResult(await listCommunityStaffPassports(communitySlug), 200);
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(
    request,
    "staff-passport",
    passportActionSchema,
    30
  );
  if (!validated.ok) return validated.response;
  const { communitySlug } = await params;
  const req = validated.data;

  switch (req.action) {
    case "issue_passport":
      return jsonFromServiceResult(
        await issueStaffPassport({
          communitySlug,
          staffId: req.payload.staffId || undefined,
          fullName: req.payload.fullName,
          designation: req.payload.designation,
          policeVerificationStatus: req.payload.policeVerificationStatus,
          userId: req.payload.userId || undefined,
        }),
        201
      );
    case "toggle_consent":
      return jsonFromServiceResult(
        await togglePassportExternalConsent({
          communitySlug,
          passportId: req.payload.passportId,
          consent: req.payload.consent,
        }),
        200
      );
    case "verify_external":
      return jsonFromServiceResult(
        await verifyExternalStaffPassport({
          communitySlug,
          passportCode: req.payload.passportCode,
        }),
        200
      );
    case "submit_dispute":
      return jsonFromServiceResult(
        await submitPassportDispute({
          communitySlug,
          passportId: req.payload.passportId,
          requestType: req.payload.requestType,
          details: req.payload.details,
        }),
        201
      );
  }
}
