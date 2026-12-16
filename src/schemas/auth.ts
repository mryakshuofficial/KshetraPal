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

export const registerAccountSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
    acceptTerms: z
      .boolean()
      .refine((v) => v === true, "You must accept the Terms of Service and Privacy Policy"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const updateAccountProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
});

export const joinCommunityCodeSchema = z.object({
  codeOrLink: z.string().trim().min(4, "Paste a registration code, invite link, or token").max(500),
});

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
  applicantName: z.string().trim().min(2, "Applicant name is required").max(120).optional(),
  email: emailSchema.optional(),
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

export const PROPERTY_TYPES = [
  "Apartment / Flat",
  "Independent House / Villa",
  "Row House",
  "Plot",
  "Commercial Suite / Shop",
  "Other",
] as const;

export const OCCUPANCY_TYPES = ["owner", "tenant"] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const residentAccessRequestSchema = z
  .object({
    registrationCode: z.string().trim().min(6, "Valid registration link code is required").max(128),
    // Property
    buildingBlock: z.string().trim().min(1, "Building or block is required").max(60),
    floorNumber: z.string().trim().min(1, "Floor is required").max(20),
    unitLabel: z.string().trim().min(1, "Flat or house number is required").max(60),
    propertyType: z.enum(PROPERTY_TYPES, { error: "Select a property type" }),
    occupancyType: z.enum(OCCUPANCY_TYPES, { error: "Select owner or tenant" }),
    // Household
    householdSize: z
      .number({ error: "Enter household size" })
      .int("Enter a whole number")
      .min(1, "Must be at least 1")
      .max(50, "Maximum 50"),
    fullName: z.string().trim().min(2, "Member name is required").max(120),
    relationship: z.string().trim().min(2, "Relationship is required").max(60),
    occupation: z.string().trim().min(2, "Occupation is required").max(100),
    email: emailSchema,
    mobile: z
      .string()
      .trim()
      .regex(/^[+\d][\d\s-]{7,18}$/, "Enter a valid mobile number"),
    householdDetails: z.string().trim().max(500).optional().default(""),
    // Optional
    vehicles: z.string().trim().max(300).optional().default(""),
    emergencyContactName: z.string().trim().max(120).optional().default(""),
    emergencyContactPhone: z.string().trim().max(30).optional().default(""),
    bloodGroup: z.string().trim().max(10).optional().default(""),
    bloodGroupConsent: z.boolean().default(false),
    professionalSkills: z.string().trim().max(300).optional().default(""),
    // Consent & Correction
    privacyConsent: z
      .boolean()
      .refine((value) => value === true, "You must acknowledge the community privacy notice"),
    correctionRequestNote: z.string().trim().max(500).optional().default(""),
  })
  .refine((data) => !data.bloodGroup || data.bloodGroupConsent, {
    message: "Explicit consent is required if sharing blood group",
    path: ["bloodGroupConsent"],
  });

export const reviewCommunityApplicationSchema = z
  .object({
    applicationId: z.string().uuid("Invalid application ID"),
    decision: z.enum(["approve", "reject"]),
    rejectionReason: z.string().trim().max(500).optional().default(""),
  })
  .refine((data) => data.decision !== "reject" || data.rejectionReason.trim().length >= 5, {
    message: "Provide a clear rejection reason (minimum 5 characters)",
    path: ["rejectionReason"],
  });

export const createRegistrationLinkSchema = z.object({
  label: z.string().trim().min(2, "Link label is required").max(100),
  defaultRoleKey: z.enum(["resident", "tenant", "family_member"]).default("resident"),
  expiresInDays: z.number().int().min(1, "Minimum 1 day").max(90, "Maximum 90 days").default(14),
});

export const reviewAccessRequestSchema = z
  .object({
    requestId: z.string().uuid("Invalid access request ID"),
    decision: z.enum(["approve", "reject"]),
    rejectionReason: z.string().trim().max(500).optional().default(""),
  })
  .refine((data) => data.decision !== "reject" || data.rejectionReason.trim().length >= 5, {
    message: "Provide a clear rejection reason (minimum 5 characters)",
    path: ["rejectionReason"],
  });

export const activateInvitationSchema = z
  .object({
    token: z.string().trim().min(12, "Invitation token is required").max(256),
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    password: z.union([strongPasswordSchema, z.literal("")]).optional(),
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

export type RegisterAccountFormValues = z.input<typeof registerAccountSchema>;
export type RegisterAccountInput = z.output<typeof registerAccountSchema>;
export type LoginFormValues = z.input<typeof loginSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateCommunityFormValues = z.input<typeof createCommunitySchema>;
export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type ResidentAccessFormValues = z.input<typeof residentAccessRequestSchema>;
export type ResidentAccessRequestInput = z.infer<typeof residentAccessRequestSchema>;
export type ReviewCommunityApplicationInput = z.infer<typeof reviewCommunityApplicationSchema>;
export type CreateRegistrationLinkFormValues = z.input<typeof createRegistrationLinkSchema>;
export type CreateRegistrationLinkInput = z.infer<typeof createRegistrationLinkSchema>;
export type ReviewAccessRequestInput = z.infer<typeof reviewAccessRequestSchema>;
export type ActivateInvitationInput = z.infer<typeof activateInvitationSchema>;
export type ContactFormValues = z.input<typeof contactInquirySchema>;
export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
