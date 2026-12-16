import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import { updateAccountProfileSchema } from "@/schemas/auth";
import { updatePersonalAccountProfile } from "@/services/account.service";

export async function POST(request: Request) {
  const parsed = await parseValidatedPostBody(
    request,
    "account-profile",
    updateAccountProfileSchema
  );
  if (!parsed.ok) {
    return parsed.response;
  }

  return jsonFromServiceResult(
    await updatePersonalAccountProfile({ fullName: parsed.data.fullName })
  );
}
