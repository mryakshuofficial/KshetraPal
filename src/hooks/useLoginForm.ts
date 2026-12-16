"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { loginSchema, type LoginFormValues, type LoginInput } from "@/schemas/auth";
import { signInWithEmailPassword, startGoogleOAuthSignIn } from "@/services/auth-client.service";

export function useLoginForm(nextPath?: string) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const form = useForm<LoginFormValues, unknown, LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: true,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    setSetupMessage(null);
    setUnverifiedEmail(null);

    const authResult = await signInWithEmailPassword({
      email: values.email,
      password: values.password,
    });

    if (!authResult.ok) {
      if (authResult.verificationRequired) {
        setUnverifiedEmail(values.email.toLowerCase());
      }
      setServerError(authResult.error.message);
      return;
    }

    const safeNext = sanitizeRedirectPath(nextPath, "");
    const routeQuery = safeNext ? `?next=${encodeURIComponent(safeNext)}` : "";
    const response = await fetch(`/api/auth/session-route${routeQuery}`, {
      method: "GET",
      credentials: "same-origin",
    });

    const payload = (await response.json()) as {
      ok: boolean;
      data?: { redirectTo: string };
      error?: { message: string };
    };

    if (!response.ok || !payload.ok || !payload.data) {
      if (response.status === 403 && payload.error?.message.toLowerCase().includes("verify")) {
        setUnverifiedEmail(values.email.toLowerCase());
      }
      setServerError(payload.error?.message ?? "Unable to resolve community workspace.");
      return;
    }

    router.push(payload.data.redirectTo);
    router.refresh();
  });

  async function handleGoogleLogin() {
    setServerError(null);
    setSetupMessage(null);
    setGoogleLoading(true);

    const result = await startGoogleOAuthSignIn({ nextPath });
    if (!result.ok) {
      setGoogleLoading(false);
      if (result.setupRequired) {
        setSetupMessage(result.error.message);
      } else {
        setServerError(result.error.message);
      }
    }
  }

  return {
    form,
    onSubmit,
    handleGoogleLogin,
    googleLoading,
    serverError,
    setupMessage,
    unverifiedEmail,
  };
}
