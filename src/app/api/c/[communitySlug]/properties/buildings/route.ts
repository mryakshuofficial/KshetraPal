import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { serviceErrorStatus } from "@/lib/utils/http";
import { createBuildingSchema } from "@/schemas/properties";
import { createPropertyBuilding } from "@/services/property.service";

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

  const rate = checkRateLimit(extractClientKey(request.headers, "prop-building"), 30, 60_000);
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

  const parsed = createBuildingSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid building payload.",
        },
      },
      { status: 400 }
    );
  }

  const { communitySlug } = await context.params;
  const result = await createPropertyBuilding({ communitySlug, input: parsed.data });
  if (!result.ok) {
    return NextResponse.json(result, { status: serviceErrorStatus(result.error.code) });
  }

  return NextResponse.json(result, { status: 201 });
}
