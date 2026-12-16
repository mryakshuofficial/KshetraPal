import { z } from "zod";
import { PROPERTY_ENTITY_TYPES } from "@/types/properties";

export const BUILDING_KINDS = [
  "building",
  "block",
  "tower",
  "wing",
  "cluster",
  "street",
  "zone",
] as const;

export const OCCUPANCY_STATUSES = ["vacant", "occupied", "under_maintenance"] as const;

export const OWNERSHIP_STATUSES = [
  "owner_occupied",
  "rented",
  "builder_inventory",
  "community_owned",
] as const;

export const createSectorSchema = z.object({
  name: z.string().trim().min(1, "Sector or phase name is required").max(80),
  code: z.string().trim().max(24).optional().default(""),
  description: z.string().trim().max(300).optional().default(""),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const createBuildingSchema = z.object({
  sectorId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1, "Building or block name is required").max(80),
  code: z.string().trim().max(24).optional().default(""),
  buildingKind: z.enum(BUILDING_KINDS).default("building"),
  totalFloors: z.number().int().min(0).max(200).nullable().optional(),
  mapX: z.number().min(-10000).max(10000).nullable().optional(),
  mapY: z.number().min(-10000).max(10000).nullable().optional(),
});

export const createFloorSchema = z.object({
  buildingId: z.string().uuid("Select a valid building or block"),
  floorNumber: z.number().int().min(-10).max(200),
  label: z.string().trim().min(1, "Floor label is required").max(40),
});

export const upsertPropertySchema = z
  .object({
    propertyId: z.string().uuid().optional(),
    sectorId: z.string().uuid().nullable().optional(),
    buildingId: z.string().uuid().nullable().optional(),
    floorId: z.string().uuid().nullable().optional(),
    propertyNumber: z.string().trim().min(1, "Property or unit number is required").max(60),
    propertyType: z.enum(PROPERTY_ENTITY_TYPES),
    customPropertyType: z.string().trim().max(60).optional().default(""),
    occupancyStatus: z.enum(OCCUPANCY_STATUSES).default("vacant"),
    ownershipStatus: z.enum(OWNERSHIP_STATUSES).default("owner_occupied"),
    ownerMembershipId: z.string().uuid().nullable().optional(),
    tenantMembershipId: z.string().uuid().nullable().optional(),
    areaSqft: z.number().positive().max(1000000).nullable().optional(),
    mapX: z.number().min(-10000).max(10000).nullable().optional(),
    mapY: z.number().min(-10000).max(10000).nullable().optional(),
    floorPlanZone: z.string().trim().max(60).optional().default(""),
    notes: z.string().trim().max(500).optional().default(""),
  })
  .refine((data) => data.propertyType !== "custom" || data.customPropertyType.trim().length >= 2, {
    message: "Specify a custom property type name",
    path: ["customPropertyType"],
  });

export type CreateSectorInput = z.infer<typeof createSectorSchema>;
export type CreateBuildingInput = z.infer<typeof createBuildingSchema>;
export type CreateFloorInput = z.infer<typeof createFloorSchema>;
export type UpsertPropertyInput = z.infer<typeof upsertPropertySchema>;
