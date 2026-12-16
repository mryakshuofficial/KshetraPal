import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveAuthorizedCommunityPortal = vi.fn();
const mockGetServerSessionSnapshot = vi.fn();
const mockRecordSecurityAuditLog = vi.fn();
const mockAdminFrom = vi.fn();
const mockAdminRpc = vi.fn();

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
    rpc: (...args: unknown[]) => mockAdminRpc(...args),
  }),
}));

vi.mock("@/services/tenant.service", () => ({
  resolveAuthorizedCommunityPortal: (...args: unknown[]) =>
    mockResolveAuthorizedCommunityPortal(...args),
  getServerSessionSnapshot: (...args: unknown[]) => mockGetServerSessionSnapshot(...args),
  recordSecurityAuditLog: (...args: unknown[]) => mockRecordSecurityAuditLog(...args),
}));

import {
  createUnconfiguredNotificationProvider,
  defaultQrScannerAdapter,
  unconfiguredPaymentGateway,
  unconfiguredUpiProvider,
} from "@/lib/integrations/providers";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { addMoney, computeLateFeeAmount, multiplyMoney, subtractMoney } from "@/lib/utils/money";
import { createNoticeSchema } from "@/schemas/operations";
import { isPollAcceptingVotes, submitPollVote } from "@/services/communication.service";
import { canTransitionComplaintStatus, getComplaintsOverview } from "@/services/complaints.service";
import {
  computeMonthlyBillBreakdown,
  createBillAdjustment,
  getFinanceOverview,
  recordManualBillPayment,
} from "@/services/finance.service";
import {
  evaluateGuestPassState,
  updateVisitorGateState,
  verifyAndConsumeGuestPass,
} from "@/services/security-gate.service";
import {
  getStaffOverview,
  recordStaffAttendance,
  recordStaffSalary,
} from "@/services/staff.service";
import { getSuperAdminDashboardData } from "@/services/super-admin.service";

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

describe("Phase 05: Money arithmetic & bill calculation", () => {
  it("computes integer minor-unit additions/subtractions without IEEE-754 float drift", () => {
    expect(addMoney([0.1, 0.2])).toBe(0.3);
    expect(subtractMoney(2500.5, 1000.25)).toBe(1500.25);
    expect(multiplyMoney(3.25, 1200)).toBe(3900);
  });

  it("computes fixed, per-sqft, and per-property-type monthly bills accurately", () => {
    const baseConfig = {
      currency: "INR",
      defaultRateMode: "fixed" as const,
      baseMaintenanceAmount: 2500,
      ratePerSqft: 3.5,
      propertyTypeRates: { villa: 4800, apartment: 2500 },
      waterCharge: 400,
      electricityCharge: 150,
      parkingCharge: 300,
      otherCharges: [{ label: "Sinking Fund", amount: 200 }],
      dueDay: 10,
      lateFeeType: "fixed" as const,
      lateFeeValue: 100,
      graceDays: 5,
    };

    const fixed = computeMonthlyBillBreakdown({
      config: baseConfig,
      propertyType: "apartment",
      areaSqft: 1100,
    });
    expect(fixed.totalAmount).toBe(3550);

    const perSqft = computeMonthlyBillBreakdown({
      config: { ...baseConfig, defaultRateMode: "per_sqft" },
      propertyType: "apartment",
      areaSqft: 1000,
    });
    expect(perSqft.fixedAmount).toBe(0);
    expect(perSqft.variableAmount).toBe(3500);
    expect(perSqft.totalAmount).toBe(4550);

    const perType = computeMonthlyBillBreakdown({
      config: { ...baseConfig, defaultRateMode: "per_property_type" },
      propertyType: "villa",
      areaSqft: 2400,
    });
    expect(perType.fixedAmount).toBe(4800);
    expect(perType.totalAmount).toBe(5850);
  });

  it("calculates fixed and percentage late fees", () => {
    expect(
      computeLateFeeAmount({
        principalAmount: 3500,
        lateFeeType: "fixed",
        lateFeeValue: 250,
      })
    ).toBe(250);

    expect(
      computeLateFeeAmount({
        principalAmount: 3500,
        lateFeeType: "percent",
        lateFeeValue: 5,
      })
    ).toBe(175);
  });
});

describe("Phase 05: Payment idempotency, adjustments & financial negative controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("records partial payment through atomic RPC and rejects duplicate idempotency keys as CONFLICT", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-treasurer",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "treasurer",
        },
      },
    });

    mockAdminRpc
      .mockResolvedValueOnce({
        data: [{ payment_id: "pay-1", new_paid_amount: 1000, new_status: "partial" }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "Duplicate payment submission ignored for this idempotency key." },
      });

    const first = await recordManualBillPayment({
      communitySlug: "emerald",
      input: {
        billId: "00000000-0000-0000-0000-000000000001",
        amount: 1000,
        paymentMethod: "upi_manual",
        referenceNumber: "UTR123",
        idempotencyKey: "pay-unique-key-1234",
        notes: "",
      },
    });
    expect(first.ok).toBe(true);

    const duplicate = await recordManualBillPayment({
      communitySlug: "emerald",
      input: {
        billId: "00000000-0000-0000-0000-000000000001",
        amount: 1000,
        paymentMethod: "upi_manual",
        referenceNumber: "UTR123",
        idempotencyKey: "pay-unique-key-1234",
        notes: "",
      },
    });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) {
      expect(duplicate.error.code).toBe("CONFLICT");
    }
  });

  it("blocks residents from modifying financial ledgers or posting adjustments", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-res",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "resident",
        },
      },
    });

    const adjResult = await createBillAdjustment({
      communitySlug: "emerald",
      input: {
        billId: "00000000-0000-0000-0000-000000000001",
        adjustmentType: "credit_note",
        amount: -500,
        reason: "Unauthorized resident waiver attempt",
      },
    });
    expect(adjResult.ok).toBe(false);
    if (!adjResult.ok) {
      expect(adjResult.error.code).toBe("FORBIDDEN");
    }
  });

  it("blocks security guard from accessing community financial records", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-guard",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "security_guard",
        },
      },
    });

    const financeRes = await getFinanceOverview("emerald");
    expect(financeRes.ok).toBe(false);
    if (!financeRes.ok) {
      expect(financeRes.error.code).toBe("FORBIDDEN");
    }
  });

  it("blocks treasurer from accessing platform Super Admin routes", async () => {
    mockGetServerSessionSnapshot.mockResolvedValue({
      ok: true,
      data: {
        user: {
          id: "u-treasurer",
          email: "treasurer@emerald.local",
          fullName: "Community Treasurer",
          isSuperAdmin: false,
        },
        memberships: [{ communityId: "comm-1", communitySlug: "emerald", role: "treasurer" }],
      },
    });

    const adminRes = await getSuperAdminDashboardData();
    expect(adminRes.ok).toBe(false);
    if (!adminRes.ok) {
      expect(adminRes.error.code).toBe("FORBIDDEN");
    }
  });

  it("scopes resident finance overview strictly to their own assigned property IDs", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-res-1",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "resident",
        },
      },
    });

    const membershipQuery = createQueryStub({ data: { id: "mem-res-1" }, error: null });
    const propsQuery = createQueryStub({ data: [{ id: "prop-A101" }], error: null });
    const billsQuery = createQueryStub({
      data: [
        {
          id: "bill-A101",
          property_id: "prop-A101",
          properties: { property_number: "A-101" },
          bill_number: "BILL-202612-A101",
          billing_month: "2026-12",
          currency: "INR",
          total_amount: "3000.00",
          adjustment_amount: "0.00",
          paid_amount: "0.00",
          balance_due: "3000.00",
          late_fee_amount: "0.00",
          due_date: "2026-12-10",
          status: "unpaid",
        },
      ],
      error: null,
    });
    const paymentsQuery = createQueryStub({ data: [], error: null });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_memberships") return membershipQuery;
      if (table === "properties") return propsQuery;
      if (table === "maintenance_bills") return billsQuery;
      if (table === "bill_payments") return paymentsQuery;
      return createQueryStub({ data: [], error: null });
    });

    const res = await getFinanceOverview("emerald");
    expect(res.ok).toBe(true);
    expect(billsQuery.in as ReturnType<typeof vi.fn>).toHaveBeenCalledWith("property_id", [
      "prop-A101",
    ]);
    if (res.ok) {
      expect(res.data.canViewCommunitySummary).toBe(false);
      expect(res.data.bills).toHaveLength(1);
    }
  });
});

describe("Phase 05: Complaints workflow & staff isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces valid complaint transitions and community reopen settings", () => {
    expect(
      canTransitionComplaintStatus({
        fromStatus: "submitted",
        toStatus: "under_review",
        allowReopen: true,
      })
    ).toBe(true);
    expect(
      canTransitionComplaintStatus({
        fromStatus: "submitted",
        toStatus: "resolved",
        allowReopen: true,
      })
    ).toBe(false);
    expect(
      canTransitionComplaintStatus({
        fromStatus: "closed",
        toStatus: "under_review",
        allowReopen: false,
      })
    ).toBe(false);
    expect(
      canTransitionComplaintStatus({
        fromStatus: "closed",
        toStatus: "under_review",
        allowReopen: true,
      })
    ).toBe(true);
  });

  it("filters staff complaints strictly to assigned_to_staff_id so staff cannot see unassigned tickets", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-staff-1",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "staff",
        },
      },
    });

    const staffProfileQuery = createQueryStub({ data: { id: "staff-row-9" }, error: null });
    const complaintsQuery = createQueryStub({ data: [], error: null });
    const updatesQuery = createQueryStub({ data: [], error: null });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_staff") return staffProfileQuery;
      if (table === "complaints") return complaintsQuery;
      if (table === "complaint_updates") return updatesQuery;
      return createQueryStub({ data: [], error: null });
    });

    const res = await getComplaintsOverview("emerald");
    expect(res.ok).toBe(true);
    expect(complaintsQuery.eq as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(
      "assigned_to_staff_id",
      "staff-row-9"
    );
  });
});

describe("Phase 05: Visitors, QR guest passes & cross-community boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates active, expired, revoked, and single-use exhausted QR passes", () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    const past = new Date(Date.now() - 3600_000).toISOString();

    expect(
      evaluateGuestPassState({
        status: "active",
        passMode: "single_use",
        useCount: 0,
        maxUses: 1,
        expiresAtIso: future,
      }).valid
    ).toBe(true);

    const expired = evaluateGuestPassState({
      status: "active",
      passMode: "single_use",
      useCount: 0,
      maxUses: 1,
      expiresAtIso: past,
    });
    expect(expired.valid).toBe(false);
    expect(expired.outcome).toBe("expired");

    const revoked = evaluateGuestPassState({
      status: "revoked",
      passMode: "multi_use",
      useCount: 0,
      maxUses: 5,
      expiresAtIso: future,
    });
    expect(revoked.valid).toBe(false);
    expect(revoked.outcome).toBe("revoked");

    const exhausted = evaluateGuestPassState({
      status: "active",
      passMode: "single_use",
      useCount: 1,
      maxUses: 1,
      expiresAtIso: future,
    });
    expect(exhausted.valid).toBe(false);
    expect(exhausted.outcome).toBe("exhausted");
  });

  it("supports visitor check-in/check-out for security operators and rejects cross-community QR lookups", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-guard-1",
          communityId: "comm-A",
          communitySlug: "alpha",
          role: "security_guard",
        },
      },
    });

    const visitorLookup = createQueryStub({
      data: { id: "v-1", property_id: "prop-1" },
      error: null,
    });
    const passLookupNull = createQueryStub({ data: null, error: null });
    const scanInsert = createQueryStub({ data: null, error: null });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "visitors") return visitorLookup;
      if (table === "guest_passes") return passLookupNull;
      if (table === "qr_scan_events") return scanInsert;
      return createQueryStub({ data: [], error: null });
    });

    const checkInRes = await updateVisitorGateState({
      communitySlug: "alpha",
      visitorId: "00000000-0000-0000-0000-000000000011",
      action: "check_in",
    });
    expect(checkInRes.ok).toBe(true);

    // Token belonging to another community is never found when scoped by portal community_id
    const crossTenantScan = await verifyAndConsumeGuestPass({
      communitySlug: "alpha",
      rawToken: "kp_gp_othercommunitytoken12345",
    });
    expect(crossTenantScan.ok).toBe(false);
    expect(passLookupNull.eq as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(
      "community_id",
      "comm-A"
    );
  });
});

describe("Phase 05: Staff permissions, attendance, notices & polling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("restricts salary records and salary writes from committee members while allowing treasurers/owners", async () => {
    const committeeCaps = getCommunityRoleCapabilities("committee_member");
    expect(committeeCaps.canManageStaff).toBe(true);
    expect(committeeCaps.canManageSalaries).toBe(false);

    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-cm",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "committee_member",
        },
      },
    });

    const salaryRes = await recordStaffSalary({
      communitySlug: "emerald",
      input: {
        staffId: "00000000-0000-0000-0000-000000000021",
        payPeriod: "2026-12",
        baseSalary: 18000,
        allowances: 2000,
        deductions: 500,
        paymentStatus: "scheduled",
        paymentReference: "",
      },
    });
    expect(salaryRes.ok).toBe(false);
    if (!salaryRes.ok) {
      expect(salaryRes.error.code).toBe("FORBIDDEN");
    }

    mockAdminFrom.mockImplementation(() => createQueryStub({ data: [], error: null }));
    const staffOverview = await getStaffOverview("emerald");
    expect(staffOverview.ok).toBe(true);
    if (staffOverview.ok) {
      expect(staffOverview.data.canManageSalaries).toBe(false);
      expect(staffOverview.data.salaries).toEqual([]);
    }
  });

  it("allows secretary to record staff attendance inside their community", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-sec",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "secretary",
        },
      },
    });

    const staffCheck = createQueryStub({ data: { id: "staff-1" }, error: null });
    const attInsert = createQueryStub({ data: { id: "att-1" }, error: null });
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_staff") return staffCheck;
      if (table === "staff_attendance") return attInsert;
      return createQueryStub({ data: [], error: null });
    });

    const res = await recordStaffAttendance({
      communitySlug: "emerald",
      input: {
        staffId: "00000000-0000-0000-0000-000000000031",
        attendanceDate: "2026-12-16",
        status: "present",
      },
    });
    expect(res.ok).toBe(true);
  });

  it("enforces notice visibility capabilities and poll voting restrictions", async () => {
    expect(getCommunityRoleCapabilities("resident").canManageCommunication).toBe(false);
    expect(getCommunityRoleCapabilities("secretary").canManageCommunication).toBe(true);
    expect(
      createNoticeSchema.safeParse({
        title: "Water Tank Cleaning",
        body: "Supply paused from 10 AM to 2 PM tomorrow.",
        category: "water_shutdown",
        priority: "high",
        status: "published",
        targetScope: "all",
      }).success
    ).toBe(true);

    const closedPoll = isPollAcceptingVotes({
      status: "closed",
      closesAtIso: new Date(Date.now() + 86400_000).toISOString(),
      eligibleRoles: [],
      userRole: "resident",
    });
    expect(closedPoll.allowed).toBe(false);

    const ineligibleRole = isPollAcceptingVotes({
      status: "open",
      closesAtIso: new Date(Date.now() + 86400_000).toISOString(),
      eligibleRoles: ["resident", "community_owner"],
      userRole: "security_guard",
    });
    expect(ineligibleRole.allowed).toBe(false);

    // Duplicate poll vote rejection returns CONFLICT
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: true,
      data: {
        context: {
          userId: "u-res-2",
          communityId: "comm-1",
          communitySlug: "emerald",
          role: "resident",
        },
      },
    });
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_polls") {
        return createQueryStub({
          data: {
            id: "poll-1",
            status: "open",
            closes_at: new Date(Date.now() + 86400_000).toISOString(),
            eligible_roles: [],
            options: [{ id: "opt-1", label: "Yes" }],
          },
          error: null,
        });
      }
      if (table === "poll_votes") {
        return createQueryStub({
          data: null,
          error: { message: "duplicate key value violates unique constraint" },
        });
      }
      return createQueryStub({ data: [], error: null });
    });

    const dupVote = await submitPollVote({
      communitySlug: "emerald",
      input: {
        pollId: "00000000-0000-0000-0000-000000000041",
        optionId: "opt-1",
      },
    });
    expect(dupVote.ok).toBe(false);
    if (!dupVote.ok) {
      expect(dupVote.error.code).toBe("CONFLICT");
    }
  });

  it("keeps external UPI, payment gateway, and notification providers safely unconfigured", async () => {
    const upi = await unconfiguredUpiProvider.createPaymentIntent({
      communityId: "comm-1",
      billId: "bill-1",
      amountDecimal: "2500.00",
      currency: "INR",
    });
    expect(upi.configured).toBe(false);
    expect(upi.ok).toBe(false);

    const gw = await unconfiguredPaymentGateway.createCheckoutSession({
      communityId: "comm-1",
      billId: "bill-1",
      amountDecimal: "2500.00",
      currency: "INR",
    });
    expect(gw.configured).toBe(false);
    expect(await unconfiguredPaymentGateway.verifyWebhookSignature("{}", "sig")).toBe(false);

    const wa = await createUnconfiguredNotificationProvider("whatsapp").send({
      channel: "whatsapp",
      recipient: "+919999999999",
      message: "Test",
      communityId: "comm-1",
    });
    expect(wa.configured).toBe(false);
    expect(
      defaultQrScannerAdapter.extractToken("https://kshetrapal.local/gate?pass=kp_gp_abc123")
    ).toBe("kp_gp_abc123");
  });
});
