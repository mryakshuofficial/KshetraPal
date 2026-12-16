import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveVerifiedMemberContext = vi.fn();
const mockGetMemberPropertyIds = vi.fn();
const mockRecordSecurityAuditLog = vi.fn();
const mockAdminFrom = vi.fn();

vi.mock("@/config/env", () => ({
  isSupabaseConfigured: () => true,
  getPublicEnv: () => ({
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-key",
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: (...args: unknown[]) => mockAdminFrom(...args),
  }),
}));

vi.mock("@/services/resident-context.helper", () => ({
  resolveVerifiedMemberContext: (...args: unknown[]) => mockResolveVerifiedMemberContext(...args),
  getMemberPropertyIds: (...args: unknown[]) => mockGetMemberPropertyIds(...args),
}));

vi.mock("@/services/tenant.service", () => ({
  recordSecurityAuditLog: (...args: unknown[]) => mockRecordSecurityAuditLog(...args),
}));

import { unconfiguredMaskedCallingProvider } from "@/lib/integrations/providers";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import {
  canCancelWithinNotice,
  createAmenityBooking,
  decideAmenityBooking,
  hasOverlappingTimeRange,
  registerForCommunityEvent,
} from "@/services/amenities-events.service";
import {
  filterVisibleDirectoryProfiles,
  sendProfessionalContactRequest,
  verifyProfessionalProfile,
} from "@/services/professional-directory.service";
import { updateFamilyMemberPermissions } from "@/services/resident-household.service";
import {
  getVehiclesAndParkingOverview,
  logVehicleEntry,
  registerVehicle,
  reviewParkingTransfer,
} from "@/services/vehicles-parking.service";

function createQueryStub(resolved: { data?: unknown; error?: unknown }) {
  const chain: Record<string, unknown> = {};
  const returnChain = () => chain;
  for (const method of [
    "select",
    "eq",
    "or",
    "in",
    "order",
    "limit",
    "update",
    "insert",
    "upsert",
  ]) {
    chain[method] = vi.fn(returnChain);
  }
  chain.maybeSingle = vi.fn(async () => resolved);
  chain.single = vi.fn(async () => resolved);
  chain.then = (resolve: (val: unknown) => void) => resolve(resolved);
  return chain;
}

describe("Phase 06: Family privacy & household isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks another resident from modifying another family household permissions", async () => {
    mockResolveVerifiedMemberContext.mockResolvedValue({
      ok: true,
      data: {
        userId: "u-res-2",
        communityId: "comm-1",
        communitySlug: "emerald",
        role: "resident",
        membershipId: "mem-res-2",
      },
    });

    mockAdminFrom.mockReturnValue(
      createQueryStub({
        data: { id: "fam-1", owner_membership_id: "mem-res-1" },
        error: null,
      })
    );

    const res = await updateFamilyMemberPermissions({
      communitySlug: "emerald",
      input: {
        familyMemberId: "00000000-0000-0000-0000-000000000101",
        canApproveVisitors: true,
        canBookAmenities: true,
        canViewBills: true,
        canRaiseComplaints: true,
        status: "active",
      },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("FORBIDDEN");
    }
  });
});

describe("Phase 06: Consent-based professional directory & privacy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("hides profiles without explicit consent or with hidden visibility from neighbor search", () => {
    const visible = filterVisibleDirectoryProfiles(
      [
        {
          id: "p-consented",
          membershipId: "m-1",
          displayName: "Dr. Asha Rao",
          occupation: "Pediatrician",
          profession: "Doctor",
          businessName: null,
          skills: ["Pediatrics"],
          servicesOffered: "Emergency advice",
          education: "MD",
          experienceYears: 10,
          serviceAvailability: "available",
          directoryVisibility: "residents_only",
          consentGranted: true,
          verifiedByAdmin: true,
          maskedContactEnabled: true,
          isOwnProfile: false,
        },
        {
          id: "p-withdrawn",
          membershipId: "m-2",
          displayName: "Hidden Neighbor",
          occupation: "Lawyer",
          profession: "Lawyer",
          businessName: null,
          skills: ["Property Law"],
          servicesOffered: null,
          education: null,
          experienceYears: null,
          serviceAvailability: "unavailable",
          directoryVisibility: "residents_only",
          consentGranted: false,
          verifiedByAdmin: false,
          maskedContactEnabled: true,
          isOwnProfile: false,
        },
        {
          id: "p-hidden-self",
          membershipId: "m-viewer",
          displayName: "Self Profile",
          occupation: "Architect",
          profession: "Architect",
          businessName: null,
          skills: [],
          servicesOffered: null,
          education: null,
          experienceYears: null,
          serviceAvailability: "on_request",
          directoryVisibility: "hidden",
          consentGranted: false,
          verifiedByAdmin: false,
          maskedContactEnabled: true,
          isOwnProfile: true,
        },
      ],
      "m-viewer",
      false
    );

    expect(visible.map((p) => p.id)).toEqual(["p-consented", "p-hidden-self"]);
  });

  it("rejects contact requests targeting neighbors who withdrew consent and blocks resident profile verification", async () => {
    mockResolveVerifiedMemberContext.mockResolvedValue({
      ok: true,
      data: {
        userId: "u-res-1",
        communityId: "comm-1",
        communitySlug: "emerald",
        role: "resident",
        membershipId: "mem-res-1",
      },
    });

    mockAdminFrom.mockReturnValue(
      createQueryStub({
        data: { id: "prof-2", consent_granted: false, directory_visibility: "hidden" },
        error: null,
      })
    );

    const contactRes = await sendProfessionalContactRequest({
      communitySlug: "emerald",
      input: {
        profileId: "00000000-0000-0000-0000-000000000201",
        subject: "Inquiry",
        message: "Need help with plumbing",
        preferredChannel: "in_app_message",
      },
    });
    expect(contactRes.ok).toBe(false);
    if (!contactRes.ok) {
      expect(contactRes.error.code).toBe("FORBIDDEN");
    }

    const verifyRes = await verifyProfessionalProfile({
      communitySlug: "emerald",
      profileId: "00000000-0000-0000-0000-000000000201",
      verified: true,
    });
    expect(verifyRes.ok).toBe(false);
    if (!verifyRes.ok) {
      expect(verifyRes.error.code).toBe("FORBIDDEN");
    }

    const maskedRes = await unconfiguredMaskedCallingProvider.initiateMaskedCall({
      communityId: "comm-1",
      callerMembershipId: "mem-res-1",
      recipientMembershipId: "mem-res-2",
    });
    expect(maskedRes.configured).toBe(false);
  });
});

describe("Phase 06: Vehicles, parking isolation & EV charging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes resident vehicle list to own owner_membership_id and blocks resident gate entry logs or transfer approvals", async () => {
    mockResolveVerifiedMemberContext.mockResolvedValue({
      ok: true,
      data: {
        userId: "u-res-1",
        communityId: "comm-1",
        communitySlug: "emerald",
        role: "resident",
        membershipId: "mem-res-1",
      },
    });

    const vehicleQuery = createQueryStub({ data: [], error: null });
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "vehicles") return vehicleQuery;
      return createQueryStub({ data: [], error: null });
    });

    const overview = await getVehiclesAndParkingOverview("emerald");
    expect(overview.ok).toBe(true);
    expect(vehicleQuery.eq as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(
      "owner_membership_id",
      "mem-res-1"
    );

    const logRes = await logVehicleEntry({
      communitySlug: "emerald",
      input: {
        registrationNumber: "GJ01AB1234",
        direction: "entry",
        gateName: "Main Gate",
      },
    });
    expect(logRes.ok).toBe(false);
    if (!logRes.ok) {
      expect(logRes.error.code).toBe("FORBIDDEN");
    }

    const transferRes = await reviewParkingTransfer({
      communitySlug: "emerald",
      input: {
        transferId: "00000000-0000-0000-0000-000000000301",
        decision: "approved",
      },
    });
    expect(transferRes.ok).toBe(false);
    if (!transferRes.ok) {
      expect(transferRes.error.code).toBe("FORBIDDEN");
    }
  });

  it("rejects linking a vehicle to a property outside the resident ownership scope", async () => {
    mockResolveVerifiedMemberContext.mockResolvedValue({
      ok: true,
      data: {
        userId: "u-res-1",
        communityId: "comm-1",
        communitySlug: "emerald",
        role: "resident",
        membershipId: "mem-res-1",
      },
    });
    mockGetMemberPropertyIds.mockResolvedValue(["00000000-0000-0000-0000-000000000001"]);

    const res = await registerVehicle({
      communitySlug: "emerald",
      input: {
        propertyId: "00000000-0000-0000-0000-000000000999",
        vehicleType: "ev",
        registrationNumber: "GJ01EV9999",
        vehicleModel: "Nexon EV",
        color: "Teal",
      },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("FORBIDDEN");
    }
  });
});

describe("Phase 06: Amenities double-booking protection, cancellations & events capacity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("detects overlapping amenity reservation windows and enforces cancellation notice hours", () => {
    expect(
      hasOverlappingTimeRange(
        "2026-12-20T18:00:00Z",
        "2026-12-20T20:00:00Z",
        "2026-12-20T19:00:00Z",
        "2026-12-20T21:00:00Z"
      )
    ).toBe(true);

    expect(
      hasOverlappingTimeRange(
        "2026-12-20T16:00:00Z",
        "2026-12-20T18:00:00Z",
        "2026-12-20T18:00:00Z",
        "2026-12-20T20:00:00Z"
      )
    ).toBe(false);

    const startIso = "2026-12-20T18:00:00Z";
    const tooLateMs = Date.parse("2026-12-20T10:00:00Z"); // 8h before < 24h notice
    const earlyMs = Date.parse("2026-12-18T12:00:00Z"); // 54h before >= 24h notice

    expect(canCancelWithinNotice(startIso, 24, tooLateMs).allowed).toBe(false);
    expect(canCancelWithinNotice(startIso, 24, earlyMs).allowed).toBe(true);
  });

  it("blocks overlapping amenity bookings with CONFLICT and blocks residents from approving bookings", async () => {
    mockResolveVerifiedMemberContext.mockResolvedValue({
      ok: true,
      data: {
        userId: "u-res-1",
        communityId: "comm-1",
        communitySlug: "emerald",
        role: "resident",
        membershipId: "mem-res-1",
      },
    });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_amenities") {
        return createQueryStub({
          data: { id: "am-1", status: "active", capacity: 50, requires_approval: true },
          error: null,
        });
      }
      if (table === "amenity_bookings") {
        return createQueryStub({
          data: [{ starts_at: "2026-12-25T17:00:00Z", ends_at: "2026-12-25T20:00:00Z" }],
          error: null,
        });
      }
      return createQueryStub({ data: [], error: null });
    });

    const overlapRes = await createAmenityBooking({
      communitySlug: "emerald",
      input: {
        amenityId: "00000000-0000-0000-0000-000000000401",
        startsAt: "2026-12-25T18:00:00Z",
        endsAt: "2026-12-25T21:00:00Z",
        purpose: "Birthday Party",
        guestCount: 20,
      },
    });
    expect(overlapRes.ok).toBe(false);
    if (!overlapRes.ok) {
      expect(overlapRes.error.code).toBe("CONFLICT");
    }

    const approveAttempt = await decideAmenityBooking({
      communitySlug: "emerald",
      input: {
        bookingId: "00000000-0000-0000-0000-000000000501",
        decision: "approved",
        reason: "",
      },
    });
    expect(approveAttempt.ok).toBe(false);
    if (!approveAttempt.ok) {
      expect(approveAttempt.error.code).toBe("FORBIDDEN");
    }
  });

  it("waitlists event registrations when capacity is reached and grants resident hub access correctly by role", async () => {
    expect(getCommunityRoleCapabilities("resident").canAccessResidentPortal).toBe(true);
    expect(getCommunityRoleCapabilities("security_guard").canAccessResidentPortal).toBe(false);
    expect(getCommunityRoleCapabilities("security_guard").canManageParkingSlots).toBe(true);

    mockResolveVerifiedMemberContext.mockResolvedValue({
      ok: true,
      data: {
        userId: "u-res-3",
        communityId: "comm-1",
        communitySlug: "emerald",
        role: "resident",
        membershipId: "mem-res-3",
      },
    });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_events") {
        return createQueryStub({
          data: { id: "ev-1", max_capacity: 10, status: "upcoming" },
          error: null,
        });
      }
      if (table === "event_registrations") {
        return createQueryStub({
          data: [{ attendee_count: 10 }],
          error: null,
        });
      }
      return createQueryStub({ data: [], error: null });
    });

    const regRes = await registerForCommunityEvent({
      communitySlug: "emerald",
      input: {
        eventId: "00000000-0000-0000-0000-000000000601",
        attendeeCount: 2,
        volunteerRole: "Stage Setup",
        notes: "",
      },
    });
    expect(regRes.ok).toBe(true);
    if (regRes.ok) {
      expect(regRes.data.status).toBe("waitlisted");
    }
  });
});
