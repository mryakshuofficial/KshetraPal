"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GoogleIcon } from "@/features/auth/GoogleIcon";
import { useLoginForm } from "@/hooks/useLoginForm";

interface LoginFormPanelProps {
  nextPath?: string;
  initialError?: string;
  resetSuccess?: boolean;
}

export function LoginFormPanel({
  nextPath,
  initialError,
  resetSuccess = false,
}: LoginFormPanelProps) {
  const [showPassword, setShowPassword] = useState(false);
  const {
    form,
    onSubmit,
    handleGoogleLogin,
    googleLoading,
    serverError,
    setupMessage,
    unverifiedEmail,
  } = useLoginForm(nextPath);

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <section className="flex min-h-screen flex-col justify-center bg-surface px-6 py-10 sm:px-10 lg:px-14">
      <div className="mx-auto w-full max-w-md space-y-7">
        <div className="space-y-4">
          <div className="lg:hidden">
            <BrandMark href="/" />
          </div>
          <div className="hidden lg:block">
            <BrandMark href="/" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Welcome Back
            </h1>
            <p className="text-sm text-muted">Sign in with your verified community account.</p>
          </div>
        </div>

        {resetSuccess ? (
          <Alert tone="success" title="Password Updated">
            Your password has been updated. Sign in with your new credentials.
          </Alert>
        ) : null}

        {initialError && !serverError ? (
          <Alert tone="error" title="Authentication Notice">
            {initialError}
          </Alert>
        ) : null}

        {serverError ? (
          <Alert
            tone={unverifiedEmail ? "warning" : "error"}
            title={unverifiedEmail ? "Email Verification Required" : "Sign In Failed"}
          >
            <div className="space-y-2">
              <p>{serverError}</p>
              {unverifiedEmail ? (
                <Link
                  href={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}&status=pending`}
                  className="inline-block font-semibold text-brand underline"
                >
                  Open Verification &amp; Resend Link
                </Link>
              ) : null}
            </div>
          </Alert>
        ) : null}

        {setupMessage ? (
          <Alert tone="warning" title="Google OAuth Setup Required">
            {setupMessage}
          </Alert>
        ) : null}

        <form onSubmit={onSubmit} noValidate className="space-y-4">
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
            autoComplete="current-password"
            placeholder="Enter your password"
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

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-muted">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-brand"
                {...register("rememberMe")}
              />
              <span>Remember me</span>
            </label>

            <Link href="/forgot-password" className="font-medium text-brand hover:underline">
              Forgot password?
            </Link>
          </div>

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
                Signing In...
              </>
            ) : (
              "Sign In"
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
          onClick={handleGoogleLogin}
          className="w-full"
        >
          <GoogleIcon />
          <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
        </Button>

        <div className="space-y-1.5 text-center text-sm text-muted">
          <p>
            New to KshetraPal?{" "}
            <Link href="/register" className="font-semibold text-brand hover:underline">
              Create Account
            </Link>
          </p>
          <p className="text-xs">
            Setting up a new community?{" "}
            <Link href="/create-community" className="font-semibold text-accent hover:underline">
              Create Community
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
