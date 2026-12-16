import { z } from "zod";

export const sosActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("trigger_sos"),
    payload: z.object({
      emergencyType: z.enum(["medical", "fire", "security", "lift_entrapment", "other"]),
      customTypeLabel: z.string().trim().max(80).optional(),
      locationNote: z
        .string()
        .trim()
        .min(3, "Specify property unit or floor/gate location.")
        .max(180),
      propertyId: z.string().uuid().optional().or(z.literal("")),
    }),
  }),
  z.object({
    action: z.literal("update_sos"),
    payload: z.object({
      alertId: z.string().uuid(),
      status: z.enum(["acknowledged", "responding", "resolved", "false_alarm"]),
      resolutionNote: z.string().trim().max(400).optional(),
    }),
  }),
  z.object({
    action: z.literal("upsert_blood_donor"),
    payload: z.object({
      bloodGroup: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
      isAvailable: z.boolean(),
      consentGranted: z.boolean(),
      contactPreference: z
        .enum(["in_app_request", "emergency_only_intercom"])
        .default("in_app_request"),
    }),
  }),
  z.object({
    action: z.literal("request_blood"),
    payload: z.object({
      donorProfileId: z.string().uuid(),
      urgency: z.enum(["routine", "urgent", "critical"]),
      note: z.string().trim().max(400).optional(),
    }),
  }),
  z.object({
    action: z.literal("respond_blood_request"),
    payload: z.object({
      requestId: z.string().uuid(),
      status: z.enum(["accepted", "declined", "fulfilled", "cancelled"]),
    }),
  }),
  z.object({
    action: z.literal("log_senior_checkin"),
    payload: z.object({
      scheduleHour: z.coerce.number().int().min(5).max(22).default(10),
      note: z.string().trim().max(240).optional(),
      escalateCheckinId: z.string().uuid().optional(),
    }),
  }),
  z.object({
    action: z.literal("create_child_profile"),
    payload: z.object({
      childName: z.string().trim().min(2).max(100),
      ageYears: z.coerce.number().int().min(1).max(17),
      authorizedGuardiansRaw: z.string().trim().min(2).max(300),
      exitAlertEnabled: z.boolean().default(true),
    }),
  }),
  z.object({
    action: z.literal("trigger_child_exit"),
    payload: z.object({
      childProfileId: z.string().uuid(),
      guardianName: z.string().trim().min(2).max(120),
      gateName: z.string().trim().min(2).max(80).default("Main Gate"),
    }),
  }),
  z.object({
    action: z.literal("decide_child_exit"),
    payload: z.object({
      exitRequestId: z.string().uuid(),
      status: z.enum(["approved", "denied", "completed"]),
    }),
  }),
]);

export const gateSyncBatchSchema = z.object({
  events: z
    .array(
      z.object({
        clientEventId: z.string().trim().min(6).max(80),
        eventType: z.enum([
          "visitor_checkin",
          "visitor_checkout",
          "qr_verify",
          "vehicle_entry",
          "patrol_ping",
        ]),
        payload: z.record(z.string(), z.unknown()).default({}),
        clientRecordedAt: z.string().min(10),
      })
    )
    .min(1)
    .max(50),
});

export const documentsAssetsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_document"),
    payload: z.object({
      category: z.enum([
        "legal",
        "resident",
        "property",
        "rental_agreement",
        "financial_receipt",
        "meeting",
        "staff",
        "emergency",
      ]),
      title: z.string().trim().min(3).max(160),
      description: z.string().trim().max(600).optional(),
      visibility: z
        .enum(["community_all", "committee_only", "owner_only", "restricted_private"])
        .default("committee_only"),
      storagePath: z
        .string()
        .trim()
        .min(4)
        .max(240)
        .refine((v) => !v.includes("..") && !v.toLowerCase().startsWith("javascript:")),
      mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
      fileSizeBytes: z.coerce.number().int().min(1).max(20_971_520),
      expiresOn: z.string().optional(),
    }),
  }),
  z.object({
    action: z.literal("add_document_version"),
    payload: z.object({
      documentId: z.string().uuid(),
      storagePath: z
        .string()
        .trim()
        .min(4)
        .max(240)
        .refine((v) => !v.includes("..") && !v.toLowerCase().startsWith("javascript:")),
      changeNote: z.string().trim().max(300).optional(),
    }),
  }),
  z.object({
    action: z.literal("create_asset"),
    payload: z.object({
      assetTag: z.string().trim().min(2).max(40),
      name: z.string().trim().min(2).max(120),
      category: z.string().trim().min(2).max(60),
      locationText: z.string().trim().min(2).max(120),
      purchaseDate: z.string().optional(),
      purchaseCost: z.coerce.number().min(0).max(100_000_000).optional(),
      vendorName: z.string().trim().max(120).optional(),
      warrantyUntil: z.string().optional(),
      amcProvider: z.string().trim().max(120).optional(),
      amcUntil: z.string().optional(),
    }),
  }),
  z.object({
    action: z.literal("log_asset_maintenance"),
    payload: z.object({
      assetId: z.string().uuid(),
      logType: z.enum(["scheduled", "repair", "inspection"]),
      summary: z.string().trim().min(4).max(400),
      cost: z.coerce.number().min(0).max(10_000_000).default(0),
      nextStatus: z.enum(["active", "under_maintenance", "retired", "disposed"]).optional(),
    }),
  }),
  z.object({
    action: z.literal("preview_import"),
    payload: z.object({
      importTarget: z.enum(["properties", "assets", "staff"]),
      sourceFormat: z.enum(["csv", "excel_csv", "pdf_text"]).default("csv"),
      rawCsv: z.string().trim().min(10).max(50_000),
    }),
  }),
  z.object({
    action: z.literal("commit_import"),
    payload: z.object({
      batchId: z.string().uuid(),
    }),
  }),
  z.object({
    action: z.literal("rollback_import"),
    payload: z.object({
      batchId: z.string().uuid(),
    }),
  }),
]);

export const settingsBrandingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_branding"),
    payload: z.object({
      communityName: z.string().trim().min(2).max(120),
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex format #RRGGBB."),
      secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex format #RRGGBB."),
      accentColor: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, "Use hex format #RRGGBB.")
        .optional(),
      backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex format #RRGGBB."),
      logoUrl: z
        .string()
        .trim()
        .max(240)
        .refine(
          (v) => v === "" || (!v.includes("..") && !v.toLowerCase().startsWith("javascript:"))
        )
        .optional(),
      faviconUrl: z
        .string()
        .trim()
        .max(240)
        .refine(
          (v) => v === "" || (!v.includes("..") && !v.toLowerCase().startsWith("javascript:"))
        )
        .optional(),
      welcomeMessage: z.string().trim().max(300).optional(),
      subdomainSlug: z
        .string()
        .trim()
        .regex(/^[a-z0-9-]{2,40}$/)
        .optional()
        .or(z.literal("")),
      customDomain: z.string().trim().max(120).optional(),
      resetDefaults: z.boolean().optional(),
    }),
  }),
  z.object({
    action: z.literal("create_workflow"),
    payload: z.object({
      name: z.string().trim().min(3).max(100),
      triggerEvent: z.enum([
        "bill_due_reminder",
        "complaint_sla_escalation",
        "staff_attendance_alert",
        "rental_agreement_expiry",
        "senior_missed_checkin",
        "visitor_pending_approval",
        "event_upcoming_reminder",
      ]),
      actionType: z.enum([
        "create_notice_draft",
        "record_reminder_digest",
        "escalate_to_admin",
        "flag_security_desk",
      ]),
      retryLimit: z.coerce.number().int().min(0).max(5).default(2),
    }),
  }),
  z.object({
    action: z.literal("run_workflow"),
    payload: z.object({
      workflowId: z.string().uuid(),
      simulateFailure: z.boolean().optional(),
    }),
  }),
  z.object({
    action: z.literal("record_sustainability"),
    payload: z.object({
      category: z.enum(["solar", "rainwater", "waste", "water_conservation", "recycling"]),
      metricLabel: z.string().trim().min(2).max(100),
      metricValue: z.coerce.number().min(0).max(1_000_000),
      unit: z.string().trim().min(1).max(30),
    }),
  }),
  z.object({
    action: z.literal("create_initiative"),
    payload: z.object({
      initiativeType: z.enum([
        "volunteering",
        "senior_assistance",
        "kids_activity",
        "skill_exchange",
        "eco_drive",
      ]),
      title: z.string().trim().min(3).max(120),
      description: z.string().trim().min(8).max(600),
      pointsReward: z.coerce.number().int().min(0).max(500).default(15),
    }),
  }),
  z.object({
    action: z.literal("submit_privacy_request"),
    payload: z.object({
      requestType: z.enum(["export", "correction", "deletion"]),
      details: z.string().trim().min(6).max(600),
    }),
  }),
  z.object({
    action: z.literal("resolve_privacy_request"),
    payload: z.object({
      requestId: z.string().uuid(),
      status: z.enum(["completed", "rejected"]),
    }),
  }),
]);
