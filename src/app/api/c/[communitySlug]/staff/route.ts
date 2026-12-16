import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  createLeaveRequestSchema,
  createStaffSalarySchema,
  createStaffSchema,
  createStaffTaskSchema,
  recordAttendanceSchema,
} from "@/schemas/operations";
import {
  assignStaffTask,
  createStaffLeaveRequest,
  createStaffProfile,
  recordStaffAttendance,
  recordStaffSalary,
} from "@/services/staff.service";

const staffActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_staff"), payload: createStaffSchema }),
  z.object({ action: z.literal("attendance"), payload: recordAttendanceSchema }),
  z.object({ action: z.literal("leave"), payload: createLeaveRequestSchema }),
  z.object({ action: z.literal("assign_task"), payload: createStaffTaskSchema }),
  z.object({ action: z.literal("record_salary"), payload: createStaffSalarySchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-staff", staffActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "create_staff":
      return jsonFromServiceResult(
        await createStaffProfile({ communitySlug, input: body.payload }),
        201
      );
    case "attendance":
      return jsonFromServiceResult(
        await recordStaffAttendance({ communitySlug, input: body.payload })
      );
    case "leave":
      return jsonFromServiceResult(
        await createStaffLeaveRequest({ communitySlug, input: body.payload }),
        201
      );
    case "assign_task":
      return jsonFromServiceResult(
        await assignStaffTask({ communitySlug, input: body.payload }),
        201
      );
    case "record_salary":
      return jsonFromServiceResult(
        await recordStaffSalary({ communitySlug, input: body.payload }),
        201
      );
  }
}
