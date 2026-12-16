import { NextResponse } from "next/server";
import type { z } from "zod";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, extractClientKey } from "@/lib/security/rate-limit";
import type { ServiceError, ServiceResult } from "@/types/result";

const ERROR_STATUS_MAP: Record<ServiceError["code"], number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 400,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export function serviceErrorStatus(code: ServiceError["code"]): number {
  return ERROR_STATUS_MAP[code];
}

export async function parseValidatedPostBody<T extends z.ZodTypeAny>(
  request: Request,
  rateScope: string,
  schema: T,
  limit = 40
): Promise<{ ok: true; data: z.output<T> } | { ok: false; response: NextResponse }> {
  if (!verifySameOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Invalid request origin." } },
        { status: 403 }
      ),
    };
  }

  const rate = checkRateLimit(extractClientKey(request.headers, rateScope), limit, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Rate limit exceeded." } },
        { status: 429 }
      ),
    };
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid JSON payload." } },
        { status: 400 }
      ),
    };
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Validation failed.",
          },
        },
        { status: 400 }
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

export function jsonFromServiceResult<T>(
  result: ServiceResult<T>,
  successStatus = 200
): NextResponse {
  if (!result.ok) {
    return NextResponse.json(result, { status: serviceErrorStatus(result.error.code) });
  }
  return NextResponse.json(result, { status: successStatus });
}
