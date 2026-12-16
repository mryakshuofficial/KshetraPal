import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, isLocalSupabaseEndpoint } from "@/config/env";

export interface EmailDispatchResult {
  dispatched: boolean;
  channel: "smtp_env" | "supabase_local_auth" | "unconfigured";
  error?: string;
}

/**
 * Dispatches verification / onboarding link emails using:
 * 1) Environment-configured SMTP relay (future production path), or
 * 2) Local Supabase Auth GoTrue -> Mailpit (127.0.0.1:54324) when running localhost dev.
 * Never fabricates delivery when configuration is absent or rejected.
 */
export async function dispatchPortalAccessEmail(params: {
  email: string;
  redirectTo: string;
}): Promise<EmailDispatchResult> {
  const smtpHost = process.env.SMTP_HOST?.trim();
  if (smtpHost) {
    // SMTP transport integration point prepared via environment configuration.
    // Returns unconfigured until an approved Node SMTP transport or HTTP relay is wired.
    return {
      dispatched: false,
      channel: "smtp_env",
      error: "Custom SMTP relay transport is not attached in this build.",
    };
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();
  if (
    !NEXT_PUBLIC_SUPABASE_URL ||
    !NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !isLocalSupabaseEndpoint(NEXT_PUBLIC_SUPABASE_URL)
  ) {
    return {
      dispatched: false,
      channel: "unconfigured",
      error: "SMTP email provider is not configured for this environment.",
    };
  }

  try {
    const anonClient = createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await anonClient.auth.signInWithOtp({
      email: params.email.toLowerCase(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: params.redirectTo,
      },
    });

    if (error) {
      return {
        dispatched: false,
        channel: "supabase_local_auth",
        error: error.message,
      };
    }

    return {
      dispatched: true,
      channel: "supabase_local_auth",
    };
  } catch (err) {
    return {
      dispatched: false,
      channel: "supabase_local_auth",
      error: err instanceof Error ? err.message : "Failed to dispatch local email.",
    };
  }
}
