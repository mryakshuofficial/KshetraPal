"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useForgotPasswordForm } from "@/hooks/useForgotPasswordForm";

export function ForgotPasswordForm() {
  const { form, onSubmit, serverError, submitted } = useForgotPasswordForm();
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  if (submitted) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Reset Link Requested">
          If an account matches that email address, a password recovery link has been sent. Open the
          link in your inbox to set a new password.
        </Alert>
        <Link
          href="/login"
          className="block text-center text-sm font-medium text-brand hover:underline"
        >
          Return to Sign In
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {serverError ? (
        <Alert tone="error" title="Reset Request Error">
          {serverError}
        </Alert>
      ) : null}

      <Input
        label="Account Email"
        type="email"
        autoComplete="email"
        placeholder="you@community.org"
        error={errors.email?.message}
        {...register("email")}
      />

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sending Link...
          </>
        ) : (
          "Send Reset Link"
        )}
      </Button>
    </form>
  );
}
