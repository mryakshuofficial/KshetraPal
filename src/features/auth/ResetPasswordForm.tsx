"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useResetPasswordForm } from "@/hooks/useResetPasswordForm";

export function ResetPasswordForm() {
  const [showPassword, setShowPassword] = useState(false);
  const { form, onSubmit, serverError, completed } = useResetPasswordForm();
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {completed ? (
        <Alert tone="success" title="Password Updated">
          Redirecting you to sign in...
        </Alert>
      ) : null}

      {serverError ? (
        <Alert tone="error" title="Update Failed">
          {serverError}
        </Alert>
      ) : null}

      <Input
        label="New Password"
        type={showPassword ? "text" : "password"}
        autoComplete="new-password"
        placeholder="Minimum 10 characters"
        hint="Use at least 10 characters with uppercase, lowercase, and a number."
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
        placeholder="Re-enter your new password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Updating...
          </>
        ) : (
          "Update Password"
        )}
      </Button>
    </form>
  );
}
