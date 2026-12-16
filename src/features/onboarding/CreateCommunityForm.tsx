"use client";

import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { COMMUNITY_TYPES } from "@/config/site";
import { useCreateCommunityForm } from "@/hooks/useCreateCommunityForm";

const TYPE_OPTIONS = COMMUNITY_TYPES.map((type) => ({ label: type, value: type }));

interface CreateCommunityFormProps {
  verifiedEmail: string;
  verifiedName: string;
}

export function CreateCommunityForm({ verifiedEmail, verifiedName }: CreateCommunityFormProps) {
  const { form, onSubmit, serverError, applicationId } = useCreateCommunityForm({
    verifiedEmail,
    verifiedName,
  });
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  if (applicationId) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Community Application Submitted (Pending Review)">
          Your application reference is{" "}
          <span className="font-mono font-semibold">{applicationId}</span>. Applications are
          reviewed by a Super Admin before provisioning—no admin privileges are granted
          automatically.
        </Alert>
        <Link href="/account" className={buttonClasses({ variant: "primary", size: "md" })}>
          View Application Status on Personal Dashboard
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {serverError ? (
        <Alert tone="error" title="Application Notice">
          {serverError}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Community Name"
          placeholder="e.g. Oakridge Heights Society"
          error={errors.communityName?.message}
          {...register("communityName")}
        />
        <Input
          label="Applicant Name"
          placeholder="Full name"
          error={errors.applicantName?.message}
          {...register("applicantName")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Verified Account Email"
          type="email"
          value={verifiedEmail}
          disabled
          hint="Derived strictly from your verified session."
        />
        <Input
          label="Mobile Number"
          type="tel"
          placeholder="+91 98765 43210"
          error={errors.mobile?.message}
          {...register("mobile")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Community Type"
          options={TYPE_OPTIONS}
          error={errors.communityType?.message}
          {...register("communityType")}
        />
        <Input
          label="Approximate Number of Properties"
          type="number"
          min={1}
          max={100000}
          error={errors.approximateProperties?.message}
          {...register("approximateProperties", { valueAsNumber: true })}
        />
      </div>

      <Input
        label="Location (City / Region)"
        placeholder="e.g. Bengaluru, Karnataka"
        error={errors.location?.message}
        {...register("location")}
      />

      <Textarea
        label="Message (Optional)"
        placeholder="Tell us about your committee structure, onboarding timeline, or custom requirements..."
        error={errors.message?.message}
        {...register("message")}
      />

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Submitting Application...
          </>
        ) : (
          "Submit Community Application"
        )}
      </Button>
    </form>
  );
}
