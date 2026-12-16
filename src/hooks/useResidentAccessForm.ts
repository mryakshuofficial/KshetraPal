"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  residentAccessRequestSchema,
  type ResidentAccessFormValues,
  type ResidentAccessRequestInput,
} from "@/schemas/auth";

export function useResidentAccessForm(initialCode = "") {
  const [serverError, setServerError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const form = useForm<ResidentAccessFormValues, unknown, ResidentAccessRequestInput>({
    resolver: zodResolver(residentAccessRequestSchema),
    defaultValues: {
      registrationCode: initialCode,
      buildingBlock: "",
      floorNumber: "",
      unitLabel: "",
      propertyType: "Apartment / Flat",
      occupancyType: "owner",
      householdSize: 1,
      fullName: "",
      relationship: "Primary Owner",
      occupation: "",
      email: "",
      mobile: "",
      householdDetails: "",
      vehicles: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      bloodGroup: "",
      bloodGroupConsent: false,
      professionalSkills: "",
      privacyConsent: false,
      correctionRequestNote: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);

    const response = await fetch("/api/onboarding/access-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(values),
    });

    const payload = (await response.json()) as {
      ok: boolean;
      data?: { requestId: string };
      error?: { message: string };
    };

    if (!response.ok || !payload.ok || !payload.data) {
      setServerError(payload.error?.message ?? "Unable to submit resident access request.");
      return;
    }

    setRequestId(payload.data.requestId);
    form.reset({
      registrationCode: values.registrationCode,
      propertyType: "Apartment / Flat",
      occupancyType: "owner",
      householdSize: 1,
      relationship: "Primary Owner",
      bloodGroupConsent: false,
      privacyConsent: false,
    });
  });

  return { form, onSubmit, serverError, requestId };
}
