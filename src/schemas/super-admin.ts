import { z } from "zod";
import { COMMUNITY_TYPES } from "@/config/site";

export const HIERARCHY_MODES = ["flexible", "multi_tower", "sector_plot", "direct_units"] as const;

export const MODULE_KEYS = [
  "core_onboarding",
  "property_management",
  "property_rentals",
  "lost_and_found",
  "borrow_from_neighbor",
] as const;

export const updateCommunityPlatformDetailsSchema = z.object({
  communityId: z.string().uuid("Invalid community ID"),
  name: z.string().trim().min(2, "Community name is required").max(120),
  communityType: z.enum(COMMUNITY_TYPES),
  location: z.string().trim().max(160).optional().default(""),
  approximateUnits: z
    .number({ error: "Enter a valid number" })
    .int()
    .min(1)
    .max(100000)
    .nullable()
    .optional(),
  description: z.string().trim().max(1000).optional().default(""),
  propertyHierarchyMode: z.enum(HIERARCHY_MODES).default("flexible"),
});

export const communityLifecycleActionSchema = z
  .object({
    communityId: z.string().uuid("Invalid community ID"),
    action: z.enum(["activate", "suspend", "reactivate"]),
    reason: z.string().trim().max(500).optional().default(""),
  })
  .refine((data) => data.action !== "suspend" || data.reason.trim().length >= 5, {
    message: "A suspension reason (minimum 5 characters) is required",
    path: ["reason"],
  });

export const toggleCommunityModuleSchema = z.object({
  communityId: z.string().uuid("Invalid community ID"),
  moduleKey: z.enum(MODULE_KEYS),
  enabled: z.boolean(),
});

export const updatePlatformSettingSchema = z.object({
  key: z.string().trim().min(2).max(100),
  valueJson: z.string().trim().min(2),
});

export type UpdateCommunityPlatformDetailsInput = z.infer<
  typeof updateCommunityPlatformDetailsSchema
>;
export type CommunityLifecycleActionInput = z.infer<typeof communityLifecycleActionSchema>;
export type ToggleCommunityModuleInput = z.infer<typeof toggleCommunityModuleSchema>;
export type UpdatePlatformSettingInput = z.infer<typeof updatePlatformSettingSchema>;
