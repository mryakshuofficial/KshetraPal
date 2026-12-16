"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createCommunitySchema,
  type CreateCommunityFormValues,
  type CreateCommunityInput,
} from "@/schemas/auth";

export function useCreateCommunityForm(defaults?: {
  verifiedName?: string;
  verifiedEmail?: string;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);

  const form = useForm<CreateCommunityFormValues, unknown, CreateCommunityInput>({
    resolver: zodResolver(createCommunitySchema),
    defaultValues: {
      communityName: "",
      applicantName: defaults?.verifiedName ?? "",
      email: defaults?.verifiedEmail ?? "",
      mobile: "",
      communityType: "Society",
      approximateProperties: 50,
      location: "",
      message: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);

    const response = await fetch("/api/onboarding/community", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(values),
    });

    const payload = (await response.json()) as {
      ok: boolean;
      data?: { applicationId: string };
      error?: { message: string };
    };

    if (!response.ok || !payload.ok || !payload.data) {
      setServerError(payload.error?.message ?? "Could not submit your community application.");
      return;
    }

    setApplicationId(payload.data.applicationId);
    form.reset();
  });

  return { form, onSubmit, serverError, applicationId };
}
