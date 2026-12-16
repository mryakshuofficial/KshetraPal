import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  createFamilyMemberSchema,
  updateFamilyPermissionsSchema,
  upsertHouseholdSchema,
} from "@/schemas/resident-experience";
import {
  addFamilyMember,
  updateFamilyMemberPermissions,
  upsertResidentHousehold,
} from "@/services/resident-household.service";

const householdActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("upsert_household"), payload: upsertHouseholdSchema }),
  z.object({ action: z.literal("add_family_member"), payload: createFamilyMemberSchema }),
  z.object({
    action: z.literal("update_family_permissions"),
    payload: updateFamilyPermissionsSchema,
  }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-household", householdActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "upsert_household":
      return jsonFromServiceResult(
        await upsertResidentHousehold({ communitySlug, input: body.payload })
      );
    case "add_family_member":
      return jsonFromServiceResult(
        await addFamilyMember({ communitySlug, input: body.payload }),
        201
      );
    case "update_family_permissions":
      return jsonFromServiceResult(
        await updateFamilyMemberPermissions({ communitySlug, input: body.payload })
      );
  }
}
