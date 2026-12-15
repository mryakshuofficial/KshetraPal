import { z } from "zod";
import { COMMUNITY_TYPES } from "@/config/site";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(254, "Email address is too long");

export const strongPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[a-z]/, "Include at least one lowercase letter")
  .regex(/[A-Z]/, "Include at least one uppercase letter")
  .regex(/[0-9]/, "Include at least one number");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128, "Password is too long"),
  rememberMe: z.boolean().default(true),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const createCommunitySchema = z.object({
  communityName: z.string().trim().min(2, "Community name is required").max(120),
  applicantName: z.string().trim().min(2, "Applicant name is required").max(120),
  email: emailSchema,
  mobile: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{7,18}$/, "Enter a valid mobile number"),
  communityType: z.enum(COMMUNITY_TYPES, {
    error: "Select a valid community type",
  }),
  approximateProperties: z
    .number({ error: "Enter a valid number of properties" })
    .int("Enter a whole number")
    .min(1, "Must be at least 1 property")
    .max(100000, "Maximum 100,000 properties"),
  location: z.string().trim().min(2, "Location is required").max(160),
  message: z.string().trim().max(1000, "Message is too long").optional().default(""),
});

export const residentAccessRequestSchema = z.object({
  registrationCode: z.string().trim().min(6, "Valid registration link code is required").max(128),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: emailSchema,
  mobile: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{7,18}$/, "Enter a valid mobile number"),
  unitLabel: z.string().trim().min(1, "Property or unit number is required").max(60),
  householdDetails: z.string().trim().max(500).optional().default(""),
});

export const activateInvitationSchema = z
  .object({
    token: z.string().trim().min(12, "Invitation token is required").max(256),
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    password: strongPasswordSchema.optional(),
    confirmPassword: z.string().optional(),
  })
  .refine((data) => !data.password || data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: emailSchema,
  organization: z.string().trim().max(120).optional().default(""),
  message: z.string().trim().min(10, "Please share at least 10 characters").max(1500),
});

export type LoginFormValues = z.input<typeof loginSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateCommunityFormValues = z.input<typeof createCommunitySchema>;
export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type ResidentAccessFormValues = z.input<typeof residentAccessRequestSchema>;
export type ResidentAccessRequestInput = z.infer<typeof residentAccessRequestSchema>;
export type ActivateInvitationInput = z.infer<typeof activateInvitationSchema>;
export type ContactFormValues = z.input<typeof contactInquirySchema>;
export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
