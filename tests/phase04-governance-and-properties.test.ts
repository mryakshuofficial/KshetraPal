import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireSuperAdminSession = vi.fn();
const mockGetServerSessionSnapshot = vi.fn();
const mockResolveAuthorizedCommunityPortal = vi.fn();
const mockRecordSecurityAuditLog = vi.fn();
const mockAdminFrom = vi.fn();
const mockInviteUserByEmail = vi.fn();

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
    auth: {
      admin: {
        inviteUserByEmail: (...args: unknown[]) => mockInviteUserByEmail(...args),
      },
    },
  }),
}));

vi.mock("@/services/tenant.service", () => ({
  getServerSessionSnapshot: (...args: unknown[]) => mockGetServerSessionSnapshot(...args),
  resolveAuthorizedCommunityPortal: (...args: unknown[]) =>
    mockResolveAuthorizedCommunityPortal(...args),
  recordSecurityAuditLog: (...args: unknown[]) => mockRecordSecurityAuditLog(...args),
}));

import {
  createBuildingSchema,
  createFloorSchema,
  createSectorSchema,
  upsertPropertySchema,
} from "@/schemas/properties";
import { communityLifecycleActionSchema } from "@/schemas/super-admin";
import {
  createPropertyBuilding,
  createPropertyFloor,
  createPropertySector,
  upsertPropertyUnit,
} from "@/services/property.service";
import {
  listCommunitiesDirectory,
  updateCommunityLifecycleStatus,
} from "@/services/super-admin-directory.service";
import {
  getSuperAdminDashboardData,
  reviewCommunityApplication,
} from "@/services/super-admin.service";

function makeQueryChain(result: { data?: unknown; count?: number | null; error?: unknown }) {
  const chain: Record<string, unknown> = {
    select: () => chain,
    insert: () => chain,
    update: () => chain,
    upsert: () => chain,
    eq: () => chain,
    in: () => chain,
    ilike: () => chain,
    gte: () => chain,
    lte: () => chain,
    order: () => chain,
    limit: () => chain,
    range: () => Promise.resolve(result),
    maybeSingle: () => Promise.resolve(result),
    single: () => Promise.resolve(result),
    then: (resolve: (val: unknown) => void) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

describe("Phase 04 governance, directory, suspension, and flexible property hierarchy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "local-service-role-key";
    mockRequireSuperAdminSession.mockReset();
  });

  it("blocks non-super-admin from Super Admin dashboard data", async () => {
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "u-owner",
          email: "owner@oakridge.local",
          emailVerified: true,
          fullName: "Owner",
          isSuperAdmin: false,
        },
        memberships: [],
        destination: { kind: "no_access", path: "/no-access" },
      },
    });

    const result = await getSuperAdminDashboardData();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("FORBIDDEN");
    }
  });

  it("filters community directory and enforces suspension reason + audit log", async () => {
    mockGetServerSessionSnapshot.mockResolvedValue({
      ok: true,
      data: {
        user: {
          id: "sa-1",
          email: "admin@kshetrapal.local",
          emailVerified: true,
          fullName: "Super Admin",
          isSuperAdmin: true,
        },
        memberships: [],
        destination: { kind: "super_admin", path: "/super-admin/dashboard" },
      },
    });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "communities") {
        return makeQueryChain({
          data: [
            {
              id: "c-1",
              slug: "oakridge",
              name: "Oakridge Society",
              community_type: "Society",
              location: "Bengaluru",
              approximate_units: 120,
              status: "active",
              created_at: "2026-12-15T00:00:00Z",
            },
          ],
          count: 1,
          error: null,
        });
      }
      return makeQueryChain({ data: [], error: null });
    });

    const dirResult = await listCommunitiesDirectory({
      query: "Oakridge",
      communityType: "Society",
      status: "active",
      page: 1,
      pageSize: 12,
    });
    expect(dirResult.ok).toBe(true);
    if (dirResult.ok) {
      expect(dirResult.data.items).toHaveLength(1);
      expect(dirResult.data.items[0]?.slug).toBe("oakridge");
    }

    // Suspension requires reason >= 5 chars
    expect(
      communityLifecycleActionSchema.safeParse({
        communityId: "00000000-0000-4000-8000-000000000001",
        action: "suspend",
        reason: "ok",
      }).success
    ).toBe(false);

    const suspendResult = await updateCommunityLifecycleStatus({
      communityId: "00000000-0000-4000-8000-000000000001",
      action: "suspend",
      reason: "Governance compliance hold requested by board.",
    });
    expect(suspendResult.ok).toBe(true);
    expect(mockRecordSecurityAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "platform.community.suspended" })
    );
  });

  it("approves community application, creates branding/modules, and audits approval", async () => {
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "sa-1",
          email: "admin@kshetrapal.local",
          emailVerified: true,
          fullName: "Super Admin",
          isSuperAdmin: true,
        },
        memberships: [],
        destination: { kind: "super_admin", path: "/super-admin/dashboard" },
      },
    });

    mockInviteUserByEmail.mockResolvedValueOnce({ error: null });

    let communitiesLookupCalls = 0;
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_creation_requests") {
        return makeQueryChain({
          data: {
            id: "app-1",
            community_name: "Banyan Residency",
            applicant_name: "Asha Rao",
            email: "asha@banyan.local",
            community_type: "Society",
            location: "Pune",
            approximate_properties: 80,
            message: "Launching portal",
            status: "pending",
          },
          error: null,
        });
      }
      if (table === "communities") {
        communitiesLookupCalls += 1;
        if (communitiesLookupCalls === 1) {
          return makeQueryChain({ data: null, error: null });
        }
        return makeQueryChain({
          data: { id: "c-new", slug: "banyan-residency", name: "Banyan Residency" },
          error: null,
        });
      }
      return makeQueryChain({ data: null, error: null });
    });

    const approved = await reviewCommunityApplication({
      applicationId: "00000000-0000-4000-8000-000000000010",
      decision: "approve",
      rejectionReason: "",
    });
    expect(approved.ok).toBe(true);
    if (approved.ok) {
      expect(approved.data.communitySlug).toBe("banyan-residency");
    }
    expect(mockRecordSecurityAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "platform.community_application.approved" })
    );
  });

  it("validates flexible property hierarchy including standalone & custom property types", () => {
    expect(createSectorSchema.safeParse({ name: "Phase 1", code: "P1" }).success).toBe(true);
    expect(
      createBuildingSchema.safeParse({ name: "Tower A", buildingKind: "tower", totalFloors: 12 })
        .success
    ).toBe(true);
    expect(
      createFloorSchema.safeParse({
        buildingId: "00000000-0000-4000-8000-000000000020",
        floorNumber: 4,
        label: "4th Floor",
      }).success
    ).toBe(true);

    // Standalone villa with no building or floor
    expect(
      upsertPropertySchema.safeParse({
        propertyNumber: "Villa-08",
        propertyType: "villa",
        occupancyStatus: "occupied",
        ownershipStatus: "owner_occupied",
      }).success
    ).toBe(true);

    // Custom property type requires customPropertyType label
    expect(
      upsertPropertySchema.safeParse({
        propertyNumber: "C-01",
        propertyType: "custom",
        customPropertyType: "",
      }).success
    ).toBe(false);

    expect(
      upsertPropertySchema.safeParse({
        propertyNumber: "C-01",
        propertyType: "custom",
        customPropertyType: "Heritage Courtyard",
      }).success
    ).toBe(true);
  });

  it("rejects unauthorized resident mutations and cross-community building references", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValueOnce({
      ok: true,
      data: {
        context: {
          communityId: "c-oak",
          communitySlug: "oakridge",
          userId: "u-res",
          role: "resident",
        },
        communityName: "Oakridge",
        branding: {} as never,
      },
    });

    const unauthorizedSector = await createPropertySector({
      communitySlug: "oakridge",
      input: { name: "North", code: "N", description: "", sortOrder: 0 },
    });
    expect(unauthorizedSector.ok).toBe(false);
    if (!unauthorizedSector.ok) {
      expect(unauthorizedSector.error.code).toBe("FORBIDDEN");
    }

    // Cross-community building reference rejected for property floor & unit
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          communityId: "c-oak",
          communitySlug: "oakridge",
          userId: "u-owner",
          role: "community_owner",
        },
        communityName: "Oakridge",
        branding: {} as never,
      },
    });
    mockAdminFrom.mockImplementation(() => makeQueryChain({ data: null, error: null }));

    const crossBuildingFloor = await createPropertyFloor({
      communitySlug: "oakridge",
      input: {
        buildingId: "00000000-0000-4000-8000-000000000999",
        floorNumber: 1,
        label: "Floor 1",
      },
    });
    expect(crossBuildingFloor.ok).toBe(false);
    if (!crossBuildingFloor.ok) {
      expect(crossBuildingFloor.error.code).toBe("FORBIDDEN");
    }

    const crossUnit = await upsertPropertyUnit({
      communitySlug: "oakridge",
      input: {
        buildingId: "00000000-0000-4000-8000-000000000999",
        propertyNumber: "A-101",
        propertyType: "apartment",
        customPropertyType: "",
        occupancyStatus: "vacant",
        ownershipStatus: "owner_occupied",
        floorPlanZone: "",
        notes: "",
      },
    });
    expect(crossUnit.ok).toBe(false);
    if (!crossUnit.ok) {
      expect(crossUnit.error.code).toBe("FORBIDDEN");
    }

    // Valid standalone village property creation audits cleanly
    mockAdminFrom.mockImplementation(() => makeQueryChain({ data: { id: "prop-1" }, error: null }));
    const validBuilding = await createPropertyBuilding({
      communitySlug: "oakridge",
      input: {
        name: "Block A",
        code: "BA",
        buildingKind: "block",
        sectorId: null,
        totalFloors: 5,
      },
    });
    expect(validBuilding.ok).toBe(true);

    const validStandalone = await upsertPropertyUnit({
      communitySlug: "oakridge",
      input: {
        propertyNumber: "Gram-14",
        propertyType: "village_property",
        customPropertyType: "",
        occupancyStatus: "occupied",
        ownershipStatus: "owner_occupied",
        floorPlanZone: "West Lane",
        notes: "",
      },
    });
    expect(validStandalone.ok).toBe(true);
    expect(mockRecordSecurityAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "community.property.created" })
    );
  });
});
