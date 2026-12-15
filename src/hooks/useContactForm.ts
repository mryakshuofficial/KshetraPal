"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  contactInquirySchema,
  type ContactFormValues,
  type ContactInquiryInput,
} from "@/schemas/auth";

export function useContactForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<ContactFormValues, unknown, ContactInquiryInput>({
    resolver: zodResolver(contactInquirySchema),
    defaultValues: { name: "", email: "", organization: "", message: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);

    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(values),
    });

    const payload = (await response.json()) as {
      ok: boolean;
      error?: { message: string };
    };

    if (!response.ok || !payload.ok) {
      setServerError(payload.error?.message ?? "Unable to send your message right now.");
      return;
    }

    setSubmitted(true);
    form.reset();
  });

  return { form, onSubmit, serverError, submitted };
}
