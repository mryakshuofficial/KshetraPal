import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/config/env";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { registerAccountSchema } from "@/schemas/auth";
import { recordSecurityAuditLog } from "@/services/tenant.service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(extractClientKey(request.headers, "auth-register"), 8, 10 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many registration attempts. Please wait before trying again.",
        },
      },
      { status: 429 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Supabase authentication is not configured yet.",
        },
      },
      { status: 503 }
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

  const parsed = registerAccountSchema.safeParse(payload);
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

  const { origin } = new URL(request.url);
  const callbackUrl = new URL("/api/auth/callback", origin);
  callbackUrl.searchParams.set("next", "/account");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: callbackUrl.toString(),
    },
  });

  if (error) {
    const normalized = error.message.toLowerCase();
    const isDuplicate =
      normalized.includes("already registered") || normalized.includes("already exists");
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: isDuplicate ? "CONFLICT" : "VALIDATION_ERROR",
          message: isDuplicate
            ? "An account with this email already exists. Please sign in or reset your password."
            : error.message || "Unable to complete account registration.",
        },
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }

  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "CONFLICT",
          message:
            "An account with this email already exists and is verified. Please sign in instead.",
        },
      },
      { status: 409 }
    );
  }

  await recordSecurityAuditLog({
    actorId: data.user?.id ?? null,
    action: "auth.account.registered",
    targetType: "profile",
    targetId: data.user?.id ?? null,
    metadata: { requiresVerification: !data.session },
  });

  return NextResponse.json(
    {
      ok: true,
      data: {
        email: parsed.data.email,
        requiresVerification: !data.session,
      },
    },
    { status: 201 }
  );
}
