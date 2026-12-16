"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GoogleIcon } from "@/features/auth/GoogleIcon";
import { activateInvitationSchema, type ActivateInvitationInput } from "@/schemas/auth";
import { startGoogleOAuthSignIn } from "@/services/auth-client.service";
import type { InvitationValidationData } from "@/types/auth";

interface ActivateInvitationFormProps {
  token: string;
  invitation: InvitationValidationData;
  signedInEmail?: string;
}

export function ActivateInvitationForm({
  token,
  invitation,
  signedInEmail,
}: ActivateInvitationFormProps) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const form = useForm<ActivateInvitationInput>({
    resolver: zodResolver(activateInvitationSchema),
    defaultValues: {
      token,
      fullName: "",
      password: "",
      confirmPassword: "",
    },
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const response = await fetch("/api/onboarding/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(values),
    });

    const payload = (await response.json()) as {
      ok: boolean;
      data?: { communitySlug: string };
      error?: { message: string };
    };

    if (!response.ok || !payload.ok || !payload.data) {
      setServerError(payload.error?.message ?? "Could not activate invitation.");
      return;
    }

    const routeRes = await fetch("/api/auth/session-route", { credentials: "same-origin" });
    const routeData = routeRes.ok
      ? ((await routeRes.json()) as { ok: boolean; data?: { redirectTo: string } })
      : null;

    router.push(
      routeData?.ok && routeData.data?.redirectTo
        ? routeData.data.redirectTo
        : `/c/${payload.data.communitySlug}/dashboard`
    );
    router.refresh();
  });

  async function handleGoogleActivate() {
    setServerError(null);
    setGoogleLoading(true);
    const result = await startGoogleOAuthSignIn({
      nextPath: `/c/${invitation.communitySlug}/dashboard`,
      inviteToken: token,
    });
    if (!result.ok) {
      setGoogleLoading(false);
      setServerError(result.error.message);
    }
  }

  const emailMatches =
    signedInEmail && signedInEmail.toLowerCase() === invitation.email.toLowerCase();

  return (
    <div className="space-y-5">
      <Alert tone="info" title={`Invitation for ${invitation.communityName}`}>
        Intended recipient: <span className="font-mono font-medium">{invitation.email}</span>. You
        must verify and sign in with this exact email address to activate membership.
      </Alert>

      {serverError ? (
        <Alert tone="error" title="Activation Error">
          {serverError}
        </Alert>
      ) : null}

      {!emailMatches ? (
        <div className="space-y-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={googleLoading}
            onClick={handleGoogleActivate}
            className="w-full"
          >
            <GoogleIcon />
            <span>
              {googleLoading ? "Connecting to Google..." : "Verify & Activate with Google"}
            </span>
          </Button>
          <p className="text-center text-xs text-muted">
            Already have an account with {invitation.email}?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(`/register?token=${token}`)}`}
              className="font-semibold text-brand hover:underline"
            >
              Sign in to link this community
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <input type="hidden" {...register("token")} />

          <Input
            label="Full Name"
            placeholder="Your full name"
            error={errors.fullName?.message}
            {...register("fullName")}
          />

          <Input
            label="Create Password (Optional for Google users)"
            type={showPassword ? "text" : "password"}
            placeholder="Minimum 10 characters"
            error={errors.password?.message}
            endAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="rounded p-1.5 text-muted hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            }
            {...register("password")}
          />

          <Input
            label="Confirm Password"
            type={showPassword ? "text" : "password"}
            placeholder="Re-enter password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />

          <Button
            type="submit"
            variant="accent"
            size="lg"
            loading={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Activating Membership...
              </>
            ) : (
              "Activate Membership"
            )}
          </Button>
        </form>
      )}
    </div>
  );
}
