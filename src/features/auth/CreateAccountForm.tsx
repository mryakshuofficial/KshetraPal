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
import {
  registerAccountSchema,
  type RegisterAccountFormValues,
  type RegisterAccountInput,
} from "@/schemas/auth";
import { startGoogleOAuthSignIn } from "@/services/auth-client.service";

export function CreateAccountForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const form = useForm<RegisterAccountFormValues, unknown, RegisterAccountInput>({
    resolver: zodResolver(registerAccountSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    setSetupMessage(null);

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(values),
    });

    const payload = (await response.json()) as {
      ok: boolean;
      data?: { email: string; requiresVerification: boolean };
      error?: { message: string };
    };

    if (!response.ok || !payload.ok || !payload.data) {
      setServerError(payload.error?.message ?? "Unable to create account.");
      return;
    }

    if (payload.data.requiresVerification) {
      router.push(`/verify-email?email=${encodeURIComponent(payload.data.email)}&status=pending`);
      router.refresh();
      return;
    }

    router.push(nextPath ?? "/account");
    router.refresh();
  });

  async function handleGoogleSignUp() {
    setServerError(null);
    setSetupMessage(null);
    setGoogleLoading(true);
    const result = await startGoogleOAuthSignIn({ nextPath: nextPath ?? "/account" });
    if (!result.ok) {
      setGoogleLoading(false);
      if (result.setupRequired) {
        setSetupMessage(result.error.message);
      } else {
        setServerError(result.error.message);
      }
    }
  }

  return (
    <div className="space-y-4">
      {serverError ? (
        <Alert tone="error" title="Registration Error">
          {serverError}
        </Alert>
      ) : null}

      {setupMessage ? (
        <Alert tone="warning" title="Google OAuth Setup Required">
          {setupMessage}
        </Alert>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="Full Name"
          autoComplete="name"
          placeholder="Your full name"
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@community.org"
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Minimum 10 characters"
          hint="Include uppercase, lowercase, and at least one number."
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
          autoComplete="new-password"
          placeholder="Re-enter your password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <div className="space-y-1">
          <label className="flex items-start gap-2 text-xs text-muted">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-border accent-brand"
              {...register("acceptTerms")}
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="font-medium text-brand underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-medium text-brand underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms?.message ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {errors.acceptTerms.message}
            </p>
          ) : null}
        </div>

        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating Account...
            </>
          ) : (
            "Create Account"
          )}
        </Button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-border" />
        <span className="px-3 text-xs font-medium tracking-wider text-muted uppercase">OR</span>
        <div className="flex-1 border-t border-border" />
      </div>

      <Button
        type="button"
        variant="secondary"
        size="lg"
        loading={googleLoading}
        onClick={handleGoogleSignUp}
        className="w-full"
      >
        <GoogleIcon />
        <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
      </Button>
    </div>
  );
}
