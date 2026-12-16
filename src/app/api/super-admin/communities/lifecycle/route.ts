import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { serviceErrorStatus } from "@/lib/utils/http";
import { communityLifecycleActionSchema } from "@/schemas/super-admin";
import { updateCommunityLifecycleStatus } from "@/services/super-admin-directory.service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(extractClientKey(request.headers, "sa-lifecycle"), 20, 60_000);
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

  const parsed = communityLifecycleActionSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid lifecycle action payload.",
        },
      },
      { status: 400 }
    );
  }

  const result = await updateCommunityLifecycleStatus(parsed.data);
  if (!result.ok) {
    return NextResponse.json(result, { status: serviceErrorStatus(result.error.code) });
  }

  return NextResponse.json(result, { status: 200 });
}
