import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { reviewAccessRequestSchema } from "@/schemas/auth";
import { reviewResidentAccessRequest } from "@/services/community-admin.service";

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(extractClientKey(request.headers, "access-review"), 30, 60_000);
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

  const parsed = reviewAccessRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid review decision.",
        },
      },
      { status: 400 }
    );
  }

  const { communitySlug } = await context.params;
  const result = await reviewResidentAccessRequest({
    communitySlug,
    input: parsed.data,
  });

  if (!result.ok) {
    const statusMap = {
      UNAUTHORIZED: 401,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      CONFLICT: 409,
      VALIDATION_ERROR: 400,
      RATE_LIMITED: 429,
      INTERNAL_ERROR: 500,
    } as const;
    return NextResponse.json(result, { status: statusMap[result.error.code] });
  }

  return NextResponse.json(result, { status: 200 });
}
