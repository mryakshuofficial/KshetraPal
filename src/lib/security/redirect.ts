import { safeRelativeRedirectSchema } from "@/schemas/common";

/**
 * Validates that a redirect target is a safe local relative path,
 * preventing open-redirect vulnerabilities after authentication.
 */
export function sanitizeRedirectPath(candidate: string | null | undefined, fallback = "/"): string {
  if (!candidate) {
    return fallback;
  }

  const parsed = safeRelativeRedirectSchema.safeParse(candidate);
  return parsed.success ? parsed.data : fallback;
}
