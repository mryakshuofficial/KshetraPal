"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function parseHashParams(rawHash: string): URLSearchParams {
  const trimmed = rawHash.startsWith("#") ? rawHash.slice(1) : rawHash;
  return new URLSearchParams(trimmed);
}

/**
 * Handles both PKCE/OTP query callbacks and server-initiated invite/OTP hash-fragment callbacks
 * from Supabase GoTrue without exposing tokens to server logs or stripping URL fragments.
 */
export function AuthConfirmClient() {
  const router = useRouter();
  const [statusMessage, setStatusMessage] = useState("Verifying your authentication link...");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function resolveConfirmation() {
      const search = new URLSearchParams(window.location.search);
      const hash = parseHashParams(window.location.hash);

      const code = search.get("code");
      const tokenHash = search.get("token_hash");
      const queryError = search.get("error_code") ?? search.get("error");
      if (code || tokenHash || queryError) {
        window.location.replace(`/api/auth/callback${window.location.search}`);
        return;
      }

      const inviteToken = search.get("invite");
      const safeNext = sanitizeRedirectPath(search.get("next"), "/account");

      const hashErrorCode = hash.get("error_code") ?? hash.get("error");
      const hashErrorDescription = hash.get("error_description");
      if (hashErrorCode || hashErrorDescription) {
        const isExpired =
          hashErrorCode === "otp_expired" ||
          (hashErrorDescription ?? "").toLowerCase().includes("expired");

        if (safeNext === "/reset-password" || isExpired) {
          const target =
            safeNext === "/reset-password"
              ? "/reset-password?error=expired"
              : `/verify-email?status=expired&message=${encodeURIComponent(
                  "Verification link has expired. Enter your email below to request a new link."
                )}`;
          router.replace(target);
          return;
        }

        if (active) {
          setErrorMessage(hashErrorDescription ?? "Authentication link is invalid or expired.");
        }
        return;
      }

      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const hashType = hash.get("type");

      if (!accessToken || !refreshToken) {
        if (active) {
          setErrorMessage(
            "Verification link parameters are missing or already consumed. Please sign in or request a new link."
          );
        }
        return;
      }

      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      // Remove fragment tokens from browser history cleanly once session is persisted.
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);

      if (error) {
        if (active) {
          setErrorMessage(error.message || "Could not verify your authentication session.");
        }
        return;
      }

      if (inviteToken) {
        if (active) {
          setStatusMessage("Email verified. Opening invitation activation...");
        }
        router.replace(`/register?token=${encodeURIComponent(inviteToken)}`);
        router.refresh();
        return;
      }

      if (safeNext === "/reset-password" || hashType === "recovery") {
        router.replace("/reset-password");
        router.refresh();
        return;
      }

      try {
        const res = await fetch(`/api/auth/session-route?next=${encodeURIComponent(safeNext)}`, {
          credentials: "same-origin",
        });
        if (res.ok) {
          const body = (await res.json()) as { ok: boolean; data?: { redirectTo: string } };
          if (body.ok && body.data?.redirectTo) {
            router.replace(body.data.redirectTo);
            router.refresh();
            return;
          }
        }
      } catch {
        // Fall through to safeNext default
      }

      router.replace(safeNext);
      router.refresh();
    }

    void resolveConfirmation();
    return () => {
      active = false;
    };
  }, [router]);

  if (errorMessage) {
    return (
      <div className="space-y-4">
        <Alert tone="error" title="Verification Link Invalid or Expired">
          {errorMessage}
        </Alert>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link
            href="/verify-email?status=expired"
            className="font-semibold text-brand hover:underline"
          >
            Resend Verification Email
          </Link>
          <span className="text-muted-fg">•</span>
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Return to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-fg">
      <Loader2 className="h-4 w-4 animate-spin text-brand" />
      <span>{statusMessage}</span>
    </div>
  );
}
