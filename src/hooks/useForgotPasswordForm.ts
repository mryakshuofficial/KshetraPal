"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/schemas/auth";
import { requestPasswordReset } from "@/services/auth-client.service";

export function useForgotPasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await requestPasswordReset(values.email);

    if (!result.ok) {
      setServerError(result.error.message);
      return;
    }

    setSubmitted(true);
  });

  return { form, onSubmit, serverError, submitted };
}
