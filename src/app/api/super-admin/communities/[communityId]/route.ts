import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { serviceErrorStatus } from "@/lib/utils/http";
import { updateCommunityPlatformDetailsSchema } from "@/schemas/super-admin";
import { updateCommunityPlatformDetails } from "@/services/super-admin-directory.service";

interface RouteContext {
  params: Promise<{ communityId: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(extractClientKey(request.headers, "sa-comm-edit"), 25, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: { code: "RATE_LIMITED", message: "Rate limit exceeded." } },
      { status: 429 }
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid JSON payload." } },
      { status: 400 }
    );
  }

  const { communityId } = await context.params;
  const parsed = updateCommunityPlatformDetailsSchema.safeParse({
    ...(typeof payload === "object" && payload !== null ? payload : {}),
    communityId,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid community update payload.",
        },
      },
      { status: 400 }
    );
  }

  const result = await updateCommunityPlatformDetails(parsed.data);
  if (!result.ok) {
    return NextResponse.json(result, { status: serviceErrorStatus(result.error.code) });
  }

  return NextResponse.json(result, { status: 200 });
}
