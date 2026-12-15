import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { contactInquirySchema } from "@/schemas/auth";
import { recordSecurityAuditLog } from "@/services/tenant.service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(extractClientKey(request.headers, "contact"), 5, 10 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many messages sent recently. Please try again later.",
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

  const parsed = contactInquirySchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Check your contact form entries.",
        },
      },
      { status: 400 }
    );
  }

  await recordSecurityAuditLog({
    action: "public.contact_inquiry.received",
    targetType: "contact_inquiry",
    metadata: {
      hasOrganization: Boolean(parsed.data.organization),
    },
  });

  return NextResponse.json({ ok: true, data: { received: true } }, { status: 200 });
}
