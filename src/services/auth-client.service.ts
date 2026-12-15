import { isSupabaseConfigured } from "@/config/env";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ServiceResult } from "@/types/result";

export interface ClientAuthErrorMeta {
  code: string;
  message: string;
  setupRequired?: boolean;
}

export async function signInWithEmailPassword(params: {
  email: string;
  password: string;
}): Promise<ServiceResult<{ userId: string }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message:
          "Supabase authentication is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      },
    };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: params.email,
      password: params.password,
    });

    if (error || !data.user) {
      return {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid email or password, or email verification is still pending.",
        },
      };
    }

    return { ok: true, data: { userId: data.user.id } };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to complete sign-in right now. Please try again.",
      },
    };
  }
}

export async function startGoogleOAuthSignIn(params?: {
  nextPath?: string;
  inviteToken?: string;
}): Promise<ServiceResult<{ redirected: true }> & { setupRequired?: boolean }> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      setupRequired: true,
      error: {
        code: "UNAUTHORIZED",
        message:
          "Google OAuth requires Supabase configuration. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and enable the Google provider in Supabase Auth.",
      },
    };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const safeNext = sanitizeRedirectPath(params?.nextPath, "/");
    const callbackUrl = new URL("/api/auth/callback", window.location.origin);
    if (safeNext !== "/") {
      callbackUrl.searchParams.set("next", safeNext);
    }
    if (params?.inviteToken) {
      callbackUrl.searchParams.set("invite", params.inviteToken);
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl.toString(),
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error) {
      const normalized = error.message.toLowerCase();
      const providerMissing =
        normalized.includes("provider is not enabled") ||
        normalized.includes("unsupported provider");

      return {
        ok: false,
        setupRequired: providerMissing,
        error: {
          code: "UNAUTHORIZED",
          message: providerMissing
            ? "Google OAuth provider is not enabled yet in Supabase Auth. Configure Google Client ID and Client Secret in your Supabase dashboard."
            : "Unable to initiate Google sign-in. Please verify your OAuth configuration.",
        },
      };
    }

    if (data.url) {
      window.location.assign(data.url);
    }

    return { ok: true, data: { redirected: true } };
  } catch {
    return {
      ok: false,
      setupRequired: true,
      error: {
        code: "INTERNAL_ERROR",
        message:
          "Google OAuth could not be started. Verify Supabase and Google OAuth configuration.",
      },
    };
  }
}

export async function requestPasswordReset(email: string): Promise<ServiceResult<{ sent: true }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Supabase authentication is not configured yet.",
      },
    };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const callbackUrl = new URL("/api/auth/callback", window.location.origin);
    callbackUrl.searchParams.set("next", "/reset-password");

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl.toString(),
    });

    if (error) {
      return {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Unable to process password reset request right now.",
        },
      };
    }

    return { ok: true, data: { sent: true } };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to process password reset request right now.",
      },
    };
  }
}

export async function updateAuthenticatedPassword(
  password: string
): Promise<ServiceResult<{ updated: true }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Supabase authentication is not configured yet.",
      },
    };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Could not update password. Your recovery link may have expired.",
        },
      };
    }

    return { ok: true, data: { updated: true } };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to update password right now.",
      },
    };
  }
}
