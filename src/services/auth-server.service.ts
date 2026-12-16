import type { EmailOtpType } from "@supabase/supabase-js";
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

const VALID_OTP_TYPES: ReadonlyArray<EmailOtpType> = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

/**
 * Exchanges a Supabase Auth PKCE code or verifies an OTP token_hash,
 * checks email verification, handles expired links cleanly, and resolves
 * the authoritative post-authentication redirect destination.
 */
export async function completeAuthCallback(params: {
  code: string | null;
  tokenHash?: string | null;
  otpType?: string | null;
  nextPath: string | null;
  inviteToken: string | null;
  oauthSource?: boolean;
  errorCode?: string | null;
  errorDescription?: string | null;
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

  const safeNext = sanitizeRedirectPath(params.nextPath, "");

  if (params.errorCode || params.errorDescription) {
    const expired =
      params.errorCode === "otp_expired" ||
      (params.errorDescription ?? "").toLowerCase().includes("expired");

    if (safeNext === "/reset-password") {
      return {
        ok: true,
        data: { redirectTo: "/reset-password?error=expired" },
      };
    }

    if (expired) {
      return {
        ok: true,
        data: {
          redirectTo: `/verify-email?status=expired&message=${encodeURIComponent(
            "Verification link has expired. Enter your email below to resend a fresh link."
          )}`,
        },
      };
    }

    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: params.errorDescription ?? "Authentication link is invalid or expired.",
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  let authUser: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null = null;

  if (params.code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error || !data.user || !data.user.email) {
      if (safeNext === "/reset-password") {
        return { ok: true, data: { redirectTo: "/reset-password?error=expired" } };
      }
      return {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication callback verification failed or link has expired.",
        },
      };
    }
    authUser = data.user;
  } else if (
    params.tokenHash &&
    params.otpType &&
    VALID_OTP_TYPES.includes(params.otpType as EmailOtpType)
  ) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: params.tokenHash,
      type: params.otpType as EmailOtpType,
    });
    if (error || !data.user || !data.user.email) {
      if (params.otpType === "recovery" || safeNext === "/reset-password") {
        return { ok: true, data: { redirectTo: "/reset-password?error=expired" } };
      }
      return {
        ok: true,
        data: {
          redirectTo: `/verify-email?status=expired&message=${encodeURIComponent(
            "Verification link has expired or was already used."
          )}`,
        },
      };
    }
    authUser = data.user;
  } else {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Missing authentication verification parameters in callback.",
      },
    };
  }

  if (!authUser || !authUser.email) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Verified user session could not be established.",
      },
    };
  }

  const emailVerified = isUserEmailVerified(authUser);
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

  if (safeNext === "/reset-password" || params.otpType === "recovery") {
    return { ok: true, data: { redirectTo: "/reset-password" } };
  }

  if (params.inviteToken) {
    if (params.oauthSource) {
      const displayName =
        typeof authUser.user_metadata?.full_name === "string"
          ? authUser.user_metadata.full_name
          : (authUser.email.split("@")[0] ?? "Member");

      const activation = await activateInvitationForAuthenticatedUser({
        input: {
          token: params.inviteToken,
          fullName: displayName,
        },
        userId: authUser.id,
        authenticatedEmail: authUser.email,
        emailVerified,
      });

      if (!activation.ok) {
        return { ok: false, error: activation.error };
      }

      const nextSnapshot = await getServerSessionSnapshot();
      return {
        ok: true,
        data: {
          redirectTo: nextSnapshot.ok
            ? nextSnapshot.data.destination.path
            : `/c/${activation.data.communitySlug}/dashboard`,
        },
      };
    }

    // Email invite click: user is now authenticated & verified; take them to /register?token=...
    // to set their password/profile name cleanly and activate membership.
    return {
      ok: true,
      data: { redirectTo: `/register?token=${encodeURIComponent(params.inviteToken)}` },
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
    (safeNext === "/account" ||
      safeNext === "/create-community" ||
      (snapshot.data.destination.kind === "community" &&
        safeNext.startsWith(`/c/${snapshot.data.destination.communitySlug}`)))
  ) {
    return { ok: true, data: { redirectTo: safeNext } };
  }

  return { ok: true, data: { redirectTo: snapshot.data.destination.path } };
}
