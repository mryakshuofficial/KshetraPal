import { z } from "zod";

export const COMPLAINT_CATEGORIES = [
  "Water",
  "Electricity",
  "Lift",
  "Plumbing",
  "Parking",
  "Cleaning",
  "Security",
  "Noise",
  "Common facilities",
  "Other",
] as const;

export const COMPLAINT_STATUSES = [
  "submitted",
  "under_review",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
] as const;

export const createComplaintSchema = z.object({
  propertyId: z.string().uuid().nullable().optional(),
  category: z.enum(COMPLAINT_CATEGORIES),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  title: z.string().trim().min(3, "Title is required").max(160),
  description: z.string().trim().min(10, "Describe the issue clearly").max(2000),
});

export const updateComplaintWorkflowSchema = z.object({
  complaintId: z.string().uuid(),
  toStatus: z.enum(COMPLAINT_STATUSES),
  assignedToStaffId: z.string().uuid().nullable().optional(),
  comment: z.string().trim().min(2, "Add a status update note").max(1000),
  visibility: z.enum(["resident_visible", "internal_only"]).default("resident_visible"),
  resolutionDetails: z.string().trim().max(1000).optional().default(""),
});

export const complaintFeedbackSchema = z.object({
  complaintId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  feedback: z.string().trim().max(600).optional().default(""),
});

export const createVisitorSchema = z.object({
  propertyId: z.string().uuid("Select a property"),
  visitorType: z.enum(["pre_approved", "walk_in"]),
  visitorName: z.string().trim().min(2).max(120),
  visitorPhone: z.string().trim().max(30).optional().default(""),
  purpose: z.string().trim().min(2).max(200),
  vehicleNumber: z.string().trim().max(30).optional().default(""),
});

export const visitorActionSchema = z.object({
  visitorId: z.string().uuid(),
  action: z.enum(["approve", "reject", "check_in", "check_out"]),
});

export const createGuestPassSchema = z.object({
  propertyId: z.string().uuid("Select a property"),
  guestName: z.string().trim().min(2).max(120),
  guestPhone: z.string().trim().max(30).optional().default(""),
  passMode: z.enum(["single_use", "multi_use"]).default("single_use"),
  maxUses: z.number().int().min(1).max(50).default(1),
  expiresInHours: z.number().int().min(1).max(720).default(24),
});

export const verifyGuestPassSchema = z.object({
  rawToken: z.string().trim().min(10).max(256),
});

export const createDeliverySchema = z.object({
  propertyId: z.string().uuid("Select a property"),
  deliveryType: z.enum(["food", "courier", "ecommerce", "service"]),
  vendorName: z.string().trim().min(2).max(100),
  trackingRef: z.string().trim().max(80).optional().default(""),
  courierPersonName: z.string().trim().max(100).optional().default(""),
});

export const createDomesticHelpSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().default(""),
  serviceCategory: z.string().trim().min(2).max(80),
  propertyId: z.string().uuid().nullable().optional(),
});

export const createIncidentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  description: z.string().trim().min(5).max(1500),
});

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().min(7).max(30),
  designation: z.string().trim().min(2).max(80),
  department: z.string().trim().min(2).max(80),
  shiftSchedule: z.string().trim().max(120).optional().default(""),
});

export const recordAttendanceSchema = z.object({
  staffId: z.string().uuid(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["present", "absent", "half_day", "on_leave"]),
});

export const createLeaveRequestSchema = z.object({
  staffId: z.string().uuid(),
  leaveType: z.string().trim().min(2).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(4).max(400),
});

export const createStaffTaskSchema = z.object({
  staffId: z.string().uuid(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional().default(""),
});

export const createStaffSalarySchema = z.object({
  staffId: z.string().uuid(),
  payPeriod: z.string().regex(/^\d{4}-\d{2}$/, "Pay period must be YYYY-MM"),
  baseSalary: z.number().min(0).max(10000000),
  allowances: z.number().min(0).max(10000000).default(0),
  deductions: z.number().min(0).max(10000000).default(0),
  paymentStatus: z.enum(["scheduled", "paid"]).default("scheduled"),
  paymentReference: z.string().trim().max(120).optional().default(""),
});

export const createNoticeSchema = z.object({
  title: z.string().trim().min(3).max(180),
  body: z.string().trim().min(5).max(4000),
  category: z.enum([
    "general",
    "maintenance",
    "water_shutdown",
    "electricity_alert",
    "event",
    "meeting",
    "emergency",
  ]),
  priority: z.enum(["normal", "high", "emergency"]).default("normal"),
  status: z.enum(["draft", "scheduled", "published"]).default("published"),
  targetScope: z.enum(["all", "buildings", "roles"]).default("all"),
  expiresAt: z.string().optional().default(""),
});

export const createPollSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(600).optional().default(""),
  optionsText: z.string().trim().min(3, "Provide at least 2 options separated by new lines"),
  closesAt: z.string().min(10, "Closing date/time is required"),
});

export const castPollVoteSchema = z.object({
  pollId: z.string().uuid(),
  optionId: z.string().trim().min(1).max(80),
});

export const createMeetingSchema = z.object({
  title: z.string().trim().min(3).max(180),
  meetingType: z.string().trim().min(2).max(60).default("committee"),
  scheduledAt: z.string().min(10),
  location: z.string().trim().min(2).max(160),
  agenda: z.string().trim().min(5).max(2000),
  minutes: z.string().trim().max(4000).optional().default(""),
});
