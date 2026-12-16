import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { createCommunitySchema } from "@/schemas/auth";
import { submitCommunityCreationApplication } from "@/services/onboarding-server.service";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(extractClientKey(request.headers, "community-apply"), 5, 10 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many applications submitted. Please wait before trying again.",
        },
      },
      { status: 429 }
    );
  }

  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    return NextResponse.json(session, {
      status: session.error.code === "FORBIDDEN" ? 403 : 401,
    });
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

  const parsed = createCommunitySchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Please verify all required fields.",
        },
      },
      { status: 400 }
    );
  }

  const result = await submitCommunityCreationApplication(parsed.data, {
    userId: session.data.user.id,
    email: session.data.user.email,
    fullName: session.data.user.fullName,
  });

  if (!result.ok) {
    const status =
      result.error.code === "CONFLICT" ? 409 : result.error.code === "FORBIDDEN" ? 403 : 503;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 201 });
}
