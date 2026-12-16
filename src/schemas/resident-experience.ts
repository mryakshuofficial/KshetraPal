import { z } from "zod";

export const upsertHouseholdSchema = z.object({
  propertyId: z.string().uuid().nullable().optional(),
  householdName: z.string().trim().min(2, "Household name is required").max(120),
  occupancyRole: z.enum(["owner", "tenant", "family"]).default("owner"),
  preferredSimpleMode: z.boolean().default(false),
  bloodGroup: z.string().trim().max(12).optional().default(""),
  emergencyContactName: z.string().trim().max(100).optional().default(""),
  emergencyContactPhone: z.string().trim().max(30).optional().default(""),
  showVehicleToSecurity: z.boolean().default(true),
  allowDirectoryListing: z.boolean().default(false),
  allowSkillSharing: z.boolean().default(false),
  shareEmergencyContact: z.boolean().default(false),
  notifyNotices: z.boolean().default(true),
  notifyBills: z.boolean().default(true),
  notifyVisitors: z.boolean().default(true),
  notifyEvents: z.boolean().default(true),
  notifyAmenities: z.boolean().default(true),
});

export const createFamilyMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(60),
  ageGroup: z.enum(["adult", "senior", "youth", "child"]).default("adult"),
  occupation: z.string().trim().max(100).optional().default(""),
  canApproveVisitors: z.boolean().default(false),
  canBookAmenities: z.boolean().default(false),
  canViewBills: z.boolean().default(false),
  canRaiseComplaints: z.boolean().default(true),
});

export const updateFamilyPermissionsSchema = z.object({
  familyMemberId: z.string().uuid(),
  canApproveVisitors: z.boolean(),
  canBookAmenities: z.boolean(),
  canViewBills: z.boolean(),
  canRaiseComplaints: z.boolean(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export const upsertProfessionalProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  occupation: z.string().trim().min(2).max(100),
  profession: z.string().trim().min(2).max(80),
  businessName: z.string().trim().max(120).optional().default(""),
  skillsText: z.string().trim().max(400).optional().default(""),
  servicesOffered: z.string().trim().max(500).optional().default(""),
  education: z.string().trim().max(200).optional().default(""),
  experienceYears: z.number().int().min(0).max(80).nullable().optional(),
  serviceAvailability: z
    .enum(["available", "weekends_only", "on_request", "unavailable"])
    .default("on_request"),
  directoryVisibility: z.enum(["hidden", "residents_only", "verified_neighbors"]).default("hidden"),
  consentGranted: z.boolean().default(false),
  maskedContactEnabled: z.boolean().default(true),
});

export const verifyProfessionalProfileSchema = z.object({
  profileId: z.string().uuid(),
  verified: z.boolean(),
});

export const createProfessionalContactRequestSchema = z.object({
  profileId: z.string().uuid(),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(1000),
  preferredChannel: z.enum(["in_app_message", "masked_callback_later"]).default("in_app_message"),
});

export const registerVehicleSchema = z.object({
  propertyId: z.string().uuid().nullable().optional(),
  vehicleType: z.enum(["car", "bike", "bicycle", "ev"]),
  registrationNumber: z.string().trim().min(3).max(30),
  vehicleModel: z.string().trim().min(2).max(100),
  color: z.string().trim().max(40).optional().default(""),
  assignedParkingSlotId: z.string().uuid().nullable().optional(),
});

export const createParkingSlotSchema = z.object({
  slotCode: z.string().trim().min(2).max(30),
  zoneLabel: z.string().trim().max(60).optional().default(""),
  slotType: z.enum(["assigned", "guest", "ev_charging", "two_wheeler", "accessible"]),
  assignedPropertyId: z.string().uuid().nullable().optional(),
  isEvReady: z.boolean().default(false),
});

export const requestParkingTransferSchema = z.object({
  slotId: z.string().uuid(),
  toPropertyId: z.string().uuid(),
  reason: z.string().trim().min(5).max(400),
});

export const reviewParkingTransferSchema = z.object({
  transferId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
});

export const reportParkingViolationSchema = z.object({
  slotId: z.string().uuid().nullable().optional(),
  vehicleRegistration: z.string().trim().min(3).max(30),
  violationType: z.enum([
    "wrong_parking",
    "unauthorized_guest_slot",
    "ev_overstay",
    "blocking_driveway",
    "other",
  ]),
  description: z.string().trim().min(5).max(600),
});

export const logVehicleEntrySchema = z.object({
  vehicleId: z.string().uuid().nullable().optional(),
  registrationNumber: z.string().trim().min(3).max(30),
  direction: z.enum(["entry", "exit"]),
  gateName: z.string().trim().min(2).max(60).default("Main Gate"),
});

export const createEvChargingBookingSchema = z.object({
  slotId: z.string().uuid(),
  vehicleId: z.string().uuid().nullable().optional(),
  startsAt: z.string().min(10),
  endsAt: z.string().min(10),
});

export const createAmenitySchema = z.object({
  name: z.string().trim().min(2).max(120),
  amenityType: z.enum([
    "clubhouse",
    "party_hall",
    "garden",
    "gym",
    "swimming_pool",
    "sports_facility",
    "custom",
  ]),
  location: z.string().trim().max(120).optional().default(""),
  capacity: z.number().int().min(1).max(5000).default(25),
  slotDurationMinutes: z.number().int().min(15).max(720).default(60),
  requiresApproval: z.boolean().default(true),
  cancellationNoticeHours: z.number().int().min(0).max(336).default(24),
  bookingRules: z.string().trim().max(600).optional().default(""),
});

export const createAmenityBookingSchema = z.object({
  amenityId: z.string().uuid(),
  propertyId: z.string().uuid().nullable().optional(),
  startsAt: z.string().min(10),
  endsAt: z.string().min(10),
  purpose: z.string().trim().min(3).max(200),
  guestCount: z.number().int().min(1).max(2000).default(1),
});

export const decideAmenityBookingSchema = z.object({
  bookingId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "cancelled"]),
  reason: z.string().trim().max(300).optional().default(""),
});

export const createCommunityEventSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.enum([
    "cultural",
    "festive",
    "sports",
    "volunteering",
    "skill_sharing",
    "meeting",
    "general",
  ]),
  description: z.string().trim().min(5).max(2000),
  venue: z.string().trim().min(2).max(160),
  amenityId: z.string().uuid().nullable().optional(),
  buildingScope: z.string().trim().max(120).optional().default(""),
  startsAt: z.string().min(10),
  endsAt: z.string().min(10),
  maxCapacity: z.number().int().min(1).max(10000).default(100),
  estimatedBudget: z.number().min(0).max(10000000).default(0),
});

export const updateEventExpenseSchema = z.object({
  eventId: z.string().uuid(),
  actualExpense: z.number().min(0).max(10000000),
  status: z.enum(["upcoming", "ongoing", "completed", "cancelled"]).optional(),
});

export const registerForEventSchema = z.object({
  eventId: z.string().uuid(),
  attendeeCount: z.number().int().min(1).max(20).default(1),
  volunteerRole: z.string().trim().max(100).optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
});
