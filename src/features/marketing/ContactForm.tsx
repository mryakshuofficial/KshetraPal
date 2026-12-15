"use client";

import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { useContactForm } from "@/hooks/useContactForm";

export function ContactForm() {
  const { form, onSubmit, serverError, submitted } = useContactForm();
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {submitted ? (
        <Alert tone="success" title="Message Received">
          Thank you for reaching out. Our onboarding team will respond to your email shortly.
        </Alert>
      ) : null}

      {serverError ? (
        <Alert tone="error" title="Could Not Send">
          {serverError}
        </Alert>
      ) : null}

      <Input
        label="Full Name"
        placeholder="Your name"
        error={errors.name?.message}
        {...register("name")}
      />

      <Input
        label="Email Address"
        type="email"
        placeholder="you@organization.org"
        error={errors.email?.message}
        {...register("email")}
      />

      <Input
        label="Community or Organization (Optional)"
        placeholder="e.g. Oakridge Residency Association"
        error={errors.organization?.message}
        {...register("organization")}
      />

      <Textarea
        label="How can we help?"
        placeholder="Share your community size, goals, or onboarding questions..."
        error={errors.message?.message}
        {...register("message")}
      />

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sending...
          </>
        ) : (
          "Send Message"
        )}
      </Button>
    </form>
  );
}
