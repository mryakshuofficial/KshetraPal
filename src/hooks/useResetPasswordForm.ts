"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema, type ResetPasswordInput } from "@/schemas/auth";
import { updateAuthenticatedPassword } from "@/services/auth-client.service";

export function useResetPasswordForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await updateAuthenticatedPassword(values.password);
    if (!result.ok) {
      setServerError(result.error.message);
      return;
    }

    setCompleted(true);
    router.push("/login?reset=success");
  });

  return { form, onSubmit, serverError, completed };
}
