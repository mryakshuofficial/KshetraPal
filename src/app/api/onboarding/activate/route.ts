import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { activateInvitationSchema } from "@/schemas/auth";
import { activateInvitationForAuthenticatedUser } from "@/services/onboarding-server.service";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(
    extractClientKey(request.headers, "invite-activate"),
    10,
    10 * 60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many activation attempts. Please wait and retry.",
        },
      },
      { status: 429 }
    );
  }

  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    return NextResponse.json(session, { status: 401 });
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

  const parsed = activateInvitationSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Please complete all required fields.",
        },
      },
      { status: 400 }
    );
  }

  const result = await activateInvitationForAuthenticatedUser({
    input: parsed.data,
    userId: session.data.user.id,
    authenticatedEmail: session.data.user.email,
    emailVerified: session.data.user.emailVerified,
  });

  if (!result.ok) {
    const statusMap = {
      UNAUTHORIZED: 401,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      CONFLICT: 409,
      VALIDATION_ERROR: 400,
      RATE_LIMITED: 429,
      INTERNAL_ERROR: 503,
    } as const;
    return NextResponse.json(result, { status: statusMap[result.error.code] });
  }

  return NextResponse.json(result, { status: 200 });
}
