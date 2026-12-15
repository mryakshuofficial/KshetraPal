import { isSupabaseConfigured } from "@/config/env";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activateInvitationForAuthenticatedUser } from "@/services/onboarding-server.service";
import {
  getServerSessionSnapshot,
  isUserEmailVerified,
  recordSecurityAuditLog,
} from "@/services/tenant.service";
import type { ServiceResult } from "@/types/result";

/**
 * Exchanges a Supabase Auth PKCE code (OAuth or email verification/recovery),
 * verifies email confirmation, optionally completes an email-matched invitation,
 * and returns a safe server-determined redirect target.
 */
export async function completeAuthCallback(params: {
  code: string | null;
  nextPath: string | null;
  inviteToken: string | null;
}): Promise<ServiceResult<{ redirectTo: string }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Supabase authentication is not configured.",
      },
    };
  }

  if (!params.code) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Missing authentication code in callback.",
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);

  if (error || !data.user || !data.user.email) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication callback verification failed.",
      },
    };
  }

  const emailVerified = isUserEmailVerified(data.user);
  if (!emailVerified) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Your email address must be verified before signing in.",
      },
    };
  }

  const safeNext = sanitizeRedirectPath(params.nextPath, "");
  if (safeNext === "/reset-password") {
    return { ok: true, data: { redirectTo: "/reset-password" } };
  }

  if (params.inviteToken) {
    const displayName =
      typeof data.user.user_metadata?.full_name === "string"
        ? data.user.user_metadata.full_name
        : (data.user.email.split("@")[0] ?? "Member");

    const activation = await activateInvitationForAuthenticatedUser({
      input: {
        token: params.inviteToken,
        fullName: displayName,
      },
      userId: data.user.id,
      authenticatedEmail: data.user.email,
      emailVerified,
    });

    if (!activation.ok) {
      return {
        ok: false,
        error: activation.error,
      };
    }

    return {
      ok: true,
      data: { redirectTo: `/c/${activation.data.communitySlug}/dashboard` },
    };
  }

  const snapshot = await getServerSessionSnapshot();
  if (!snapshot.ok) {
    return snapshot;
  }

  await recordSecurityAuditLog({
    actorId: snapshot.data.user.id,
    action: "auth.session.established",
    targetType: "profile",
    targetId: snapshot.data.user.id,
  });

  if (
    safeNext &&
    safeNext !== "/" &&
    safeNext !== "/login" &&
    snapshot.data.destination.kind === "community" &&
    safeNext.startsWith(`/c/${snapshot.data.destination.communitySlug}`)
  ) {
    return { ok: true, data: { redirectTo: safeNext } };
  }

  return { ok: true, data: { redirectTo: snapshot.data.destination.path } };
}
