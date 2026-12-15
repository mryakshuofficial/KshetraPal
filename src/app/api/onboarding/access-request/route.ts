import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { residentAccessRequestSchema } from "@/schemas/auth";
import { submitResidentAccessRequest } from "@/services/onboarding-server.service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(
    extractClientKey(request.headers, "resident-request"),
    8,
    10 * 60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many access requests. Please try again later.",
        },
      },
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

  const parsed = residentAccessRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Please review the submitted details.",
        },
      },
      { status: 400 }
    );
  }

  const result = await submitResidentAccessRequest(parsed.data);
  if (!result.ok) {
    const status = result.error.code === "FORBIDDEN" ? 403 : 503;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 201 });
}
