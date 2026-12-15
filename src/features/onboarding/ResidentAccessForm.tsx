"use client";

import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { useResidentAccessForm } from "@/hooks/useResidentAccessForm";

interface ResidentAccessFormProps {
  registrationCode: string;
}

export function ResidentAccessForm({ registrationCode }: ResidentAccessFormProps) {
  const { form, onSubmit, serverError, requestId } = useResidentAccessForm(registrationCode);
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  if (requestId) {
    return (
      <Alert tone="success" title="Access Request Submitted">
        Your request (<span className="font-mono font-semibold">{requestId}</span>) is pending
        review by your community administrator. Once approved, an invitation email will be sent to
        activate your portal access.
      </Alert>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {serverError ? (
        <Alert tone="error" title="Request Not Accepted">
          {serverError}
        </Alert>
      ) : null}

      <input type="hidden" {...register("registrationCode")} />

      <Input
        label="Full Name"
        placeholder="Resident or tenant full name"
        error={errors.fullName?.message}
        {...register("fullName")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Email Address"
          type="email"
          placeholder="resident@example.com"
          error={errors.email?.message}
          {...register("email")}
        />
        <Input
          label="Mobile Number"
          type="tel"
          placeholder="+91 98765 43210"
          error={errors.mobile?.message}
          {...register("mobile")}
        />
      </div>

      <Input
        label="Property / Unit Number"
        placeholder="e.g. Tower B, Flat 402"
        error={errors.unitLabel?.message}
        {...register("unitLabel")}
      />

      <Textarea
        label="Household Information (Optional)"
        placeholder="Ownership / tenancy details or household member names for admin verification..."
        error={errors.householdDetails?.message}
        {...register("householdDetails")}
      />

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Submitting Request...
          </>
        ) : (
          "Request Community Access"
        )}
      </Button>
    </form>
  );
}
