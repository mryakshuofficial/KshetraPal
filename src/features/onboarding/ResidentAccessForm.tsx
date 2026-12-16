"use client";

import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useResidentAccessForm } from "@/hooks/useResidentAccessForm";
import { BLOOD_GROUPS, OCCUPANCY_TYPES, PROPERTY_TYPES } from "@/schemas/auth";

interface ResidentAccessFormProps {
  registrationCode: string;
}

const PROPERTY_OPTIONS = PROPERTY_TYPES.map((value) => ({ label: value, value }));
const OCCUPANCY_OPTIONS = OCCUPANCY_TYPES.map((value) => ({
  label: value === "owner" ? "Owner" : "Tenant",
  value,
}));
const BLOOD_GROUP_OPTIONS = BLOOD_GROUPS.map((value) => ({ label: value, value }));

export function ResidentAccessForm({ registrationCode }: ResidentAccessFormProps) {
  const [showCorrection, setShowCorrection] = useState(false);
  const { form, onSubmit, serverError, requestId } = useResidentAccessForm(registrationCode);
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  if (requestId) {
    return (
      <Alert tone="success" title="Access Request Submitted (Pending Review)">
        Your request reference is <span className="font-mono font-semibold">{requestId}</span>. Your
        community administrator will review your property and household details before issuing an
        email invitation.
      </Alert>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="rounded-md border border-border bg-background p-4 text-xs leading-5 text-muted">
        <p className="flex items-center gap-2 font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
          Community Data Privacy Notice
        </p>
        <p className="mt-1">
          Submitted details are isolated strictly to this community for residency verification.
          Optional fields (vehicles, emergency contact, blood group, and skills) are never shared
          without explicit consent.
        </p>
      </div>

      {serverError ? (
        <Alert tone="error" title="Request Not Accepted">
          {serverError}
        </Alert>
      ) : null}

      <input type="hidden" {...register("registrationCode")} />

      <fieldset className="space-y-3 border-t border-border pt-4">
        <legend className="text-xs font-semibold tracking-wider text-brand uppercase">
          Property Information (Required)
        </legend>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Building / Block"
            placeholder="e.g. Tower B"
            error={errors.buildingBlock?.message}
            {...register("buildingBlock")}
          />
          <Input
            label="Floor"
            placeholder="e.g. 4th"
            error={errors.floorNumber?.message}
            {...register("floorNumber")}
          />
          <Input
            label="Flat / House No."
            placeholder="e.g. 402"
            error={errors.unitLabel?.message}
            {...register("unitLabel")}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Property Type"
            options={PROPERTY_OPTIONS}
            error={errors.propertyType?.message}
            {...register("propertyType")}
          />
          <Select
            label="Occupancy (Owner / Tenant)"
            options={OCCUPANCY_OPTIONS}
            error={errors.occupancyType?.message}
            {...register("occupancyType")}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-3 border-t border-border pt-4">
        <legend className="text-xs font-semibold tracking-wider text-brand uppercase">
          Household Information (Required)
        </legend>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Primary Member Name"
            placeholder="Full name"
            error={errors.fullName?.message}
            {...register("fullName")}
          />
          <Input
            label="Household Size"
            type="number"
            min={1}
            max={50}
            error={errors.householdSize?.message}
            {...register("householdSize", { valueAsNumber: true })}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Relationship"
            placeholder="e.g. Primary Owner, Spouse"
            error={errors.relationship?.message}
            {...register("relationship")}
          />
          <Input
            label="Occupation"
            placeholder="e.g. Engineer, Educator"
            error={errors.occupation?.message}
            {...register("occupation")}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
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

        <Textarea
          label="Additional Household Members (Optional)"
          placeholder="Names and relationships of co-residents if applicable..."
          error={errors.householdDetails?.message}
          {...register("householdDetails")}
        />
      </fieldset>

      <fieldset className="space-y-3 border-t border-border pt-4">
        <legend className="text-xs font-semibold tracking-wider text-muted uppercase">
          Optional Details
        </legend>

        <Input
          label="Vehicles (Optional)"
          placeholder="e.g. Car KA-01-AB-1234, Scooter KA-01-XY-5678"
          error={errors.vehicles?.message}
          {...register("vehicles")}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Emergency Contact Name (Optional)"
            placeholder="Contact person"
            error={errors.emergencyContactName?.message}
            {...register("emergencyContactName")}
          />
          <Input
            label="Emergency Contact Phone (Optional)"
            type="tel"
            placeholder="+91 98765 00000"
            error={errors.emergencyContactPhone?.message}
            {...register("emergencyContactPhone")}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Blood Group (Optional)"
            placeholder="Prefer not to share"
            options={BLOOD_GROUP_OPTIONS}
            error={errors.bloodGroup?.message}
            {...register("bloodGroup")}
          />
          <Input
            label="Professional Skills & Services (Optional)"
            placeholder="e.g. First Aid, Electrical, Legal"
            error={errors.professionalSkills?.message}
            {...register("professionalSkills")}
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-muted">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-border accent-brand"
            {...register("bloodGroupConsent")}
          />
          <span>
            I explicitly consent to store my optional blood group for community emergency
            assistance.
          </span>
        </label>
        {errors.bloodGroupConsent?.message ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {errors.bloodGroupConsent.message}
          </p>
        ) : null}
      </fieldset>

      <div className="space-y-3 border-t border-border pt-4">
        <button
          type="button"
          onClick={() => setShowCorrection((prev) => !prev)}
          className="text-xs font-medium text-brand hover:underline"
        >
          {showCorrection
            ? "Hide data correction note"
            : "Need to request a correction to previously submitted details?"}
        </button>

        {showCorrection ? (
          <Textarea
            label="Data Correction Request Note (Optional)"
            placeholder="Specify which previous entry needs correction by your community admin..."
            error={errors.correctionRequestNote?.message}
            {...register("correctionRequestNote")}
          />
        ) : null}

        <label className="flex items-start gap-2.5 text-xs text-foreground">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-border accent-brand"
            {...register("privacyConsent")}
          />
          <span>
            I confirm these property &amp; household details are accurate and consent to review by
            authorized community administrators.
          </span>
        </label>
        {errors.privacyConsent?.message ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {errors.privacyConsent.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Submitting Request...
          </>
        ) : (
          "Submit Resident Access Request"
        )}
      </Button>
    </form>
  );
}
