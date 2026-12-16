import { randomBytes } from "node:crypto";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { addMoney, fromMinorUnits, multiplyMoney, toMinorUnits } from "@/lib/utils/money";
import type {
  billingConfigSchema,
  createFinancialAdjustmentSchema,
  createFinancialTransactionSchema,
  recordBillPaymentSchema,
  upsertBudgetSchema,
} from "@/schemas/finance";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type { BillingConfigItem, FinanceOverviewData } from "@/types/operations";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export function computeMonthlyBillBreakdown(params: {
  config: BillingConfigItem;
  propertyType: string;
  areaSqft: number | null;
}): {
  fixedAmount: number;
  variableAmount: number;
  waterAmount: number;
  electricityAmount: number;
  parkingAmount: number;
  otherAmount: number;
  totalAmount: number;
} {
  const { config, propertyType, areaSqft } = params;
  let fixedAmount = config.baseMaintenanceAmount;
  let variableAmount = 0;

  if (config.defaultRateMode === "per_sqft" && areaSqft && areaSqft > 0) {
    variableAmount = multiplyMoney(config.ratePerSqft, areaSqft);
    fixedAmount = 0;
  } else if (config.defaultRateMode === "per_property_type") {
    const customRate = config.propertyTypeRates[propertyType];
    if (typeof customRate === "number" && customRate >= 0) {
      fixedAmount = customRate;
    }
  }

  const otherAmount = addMoney(config.otherCharges.map((c) => c.amount));
  const totalAmount = addMoney([
    fixedAmount,
    variableAmount,
    config.waterCharge,
    config.electricityCharge,
    config.parkingCharge,
    otherAmount,
  ]);

  return {
    fixedAmount,
    variableAmount,
    waterAmount: config.waterCharge,
    electricityAmount: config.electricityCharge,
    parkingAmount: config.parkingCharge,
    otherAmount,
    totalAmount,
  };
}

export async function getFinanceOverview(
  communitySlug: string
): Promise<ServiceResult<FinanceOverviewData>> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  if (!caps.canViewCommunityFinance && !caps.canViewOwnBilling) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance access is restricted for your role." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  // Identify resident's own property IDs if user is NOT a community finance viewer.
  let allowedPropertyIds: string[] | null = null;
  if (!caps.canViewCommunityFinance) {
    const { data: myMembership } = await admin
      .from("community_memberships")
      .select("id")
      .eq("community_id", communityId)
      .eq("user_id", portal.data.context.userId)
      .eq("status", "active")
      .maybeSingle();

    if (!myMembership) {
      allowedPropertyIds = [];
    } else {
      const { data: myProps } = await admin
        .from("properties")
        .select("id")
        .eq("community_id", communityId)
        .or(`owner_membership_id.eq.${myMembership.id},tenant_membership_id.eq.${myMembership.id}`);
      allowedPropertyIds = (myProps ?? []).map((p) => p.id);
    }
  }

  let billsQuery = admin
    .from("maintenance_bills")
    .select("*, properties(property_number)")
    .eq("community_id", communityId)
    .order("billing_month", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (allowedPropertyIds !== null) {
    if (allowedPropertyIds.length === 0) {
      return {
        ok: true,
        data: {
          canManage: false,
          canViewCommunitySummary: false,
          currency: "INR",
          config: null,
          summary: { totalBilled: 0, totalCollected: 0, outstandingAmount: 0, monthlyExpenses: 0 },
          bills: [],
          payments: [],
          transactions: [],
          budgets: [],
        },
      };
    }
    billsQuery = billsQuery.in("property_id", allowedPropertyIds);
  }

  const [configRes, billsRes, txRes, budgetsRes] = await Promise.all([
    caps.canViewCommunityFinance
      ? admin.from("billing_configs").select("*").eq("community_id", communityId).maybeSingle()
      : Promise.resolve({ data: null }),
    billsQuery,
    caps.canViewCommunityFinance
      ? admin
          .from("financial_transactions")
          .select("*")
          .eq("community_id", communityId)
          .order("transaction_date", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    caps.canViewCommunityFinance
      ? admin
          .from("community_budgets")
          .select("*")
          .eq("community_id", communityId)
          .order("fiscal_year", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const bills = (billsRes.data ?? []).map((row) => {
    const prop = Array.isArray(row.properties) ? row.properties[0] : row.properties;
    return {
      id: row.id,
      propertyId: row.property_id,
      propertyNumber:
        prop && typeof prop.property_number === "string" ? prop.property_number : "Unit",
      billNumber: row.bill_number,
      billingMonth: row.billing_month,
      currency: row.currency,
      totalAmount: Number(row.total_amount),
      adjustmentAmount: Number(row.adjustment_amount),
      paidAmount: Number(row.paid_amount),
      balanceDue: Number(row.balance_due),
      lateFeeAmount: Number(row.late_fee_amount),
      dueDate: row.due_date,
      status: row.status,
    };
  });

  const billIds = bills.map((b) => b.id);
  const { data: paymentRows } =
    billIds.length > 0
      ? await admin
          .from("bill_payments")
          .select("*")
          .eq("community_id", communityId)
          .in("bill_id", billIds)
          .order("paid_at", { ascending: false })
          .limit(100)
      : { data: [] };

  const payments = (paymentRows ?? []).map((p) => ({
    id: p.id,
    billId: p.bill_id,
    receiptNumber: p.receipt_number,
    amount: Number(p.amount),
    currency: p.currency,
    paymentMethod: p.payment_method,
    referenceNumber: p.reference_number,
    verificationStatus: p.verification_status,
    paidAt: p.paid_at,
  }));

  const transactions = (txRes.data ?? []).map((t) => ({
    id: t.id,
    entryType: t.entry_type as "income" | "expense" | "vendor_payment",
    category: t.category,
    title: t.title,
    vendorName: t.vendor_name,
    amount: Number(t.amount),
    currency: t.currency,
    transactionDate: t.transaction_date,
    approvalStatus: t.approval_status as "pending" | "approved" | "rejected",
    referenceNumber: t.reference_number,
  }));

  const configRow = configRes.data;
  const config: BillingConfigItem | null = configRow
    ? {
        currency: configRow.currency,
        defaultRateMode: configRow.default_rate_mode,
        baseMaintenanceAmount: Number(configRow.base_maintenance_amount),
        ratePerSqft: Number(configRow.rate_per_sqft),
        propertyTypeRates: (configRow.property_type_rates as Record<string, number>) ?? {},
        waterCharge: Number(configRow.water_charge),
        electricityCharge: Number(configRow.electricity_charge),
        parkingCharge: Number(configRow.parking_charge),
        otherCharges: Array.isArray(configRow.other_charges)
          ? (configRow.other_charges as Array<{ label: string; amount: number }>)
          : [],
        dueDay: configRow.due_day,
        lateFeeType: configRow.late_fee_type,
        lateFeeValue: Number(configRow.late_fee_value),
        graceDays: configRow.grace_days,
      }
    : null;

  const totalBilled = addMoney(bills.map((b) => addMoney([b.totalAmount, b.adjustmentAmount])));
  const totalCollected = addMoney(bills.map((b) => b.paidAmount));
  const outstandingAmount = addMoney(bills.map((b) => b.balanceDue));
  const monthlyExpenses = addMoney(
    transactions
      .filter((t) => t.entryType !== "income" && t.approvalStatus === "approved")
      .map((t) => t.amount)
  );

  return {
    ok: true,
    data: {
      canManage: caps.canManageFinance,
      canViewCommunitySummary: caps.canViewCommunityFinance,
      currency: config?.currency ?? "INR",
      config,
      summary: { totalBilled, totalCollected, outstandingAmount, monthlyExpenses },
      bills,
      payments,
      transactions,
      budgets: (budgetsRes.data ?? []).map((b) => ({
        id: b.id,
        fiscalYear: b.fiscal_year,
        category: b.category,
        allocatedAmount: Number(b.allocated_amount),
      })),
    },
  };
}

export async function saveBillingConfig(params: {
  communitySlug: string;
  input: z.infer<typeof billingConfigSchema>;
}): Promise<ServiceResult<{ saved: true }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  let typeRates: Record<string, number> = {};
  let otherCharges: Array<{ label: string; amount: number }> = [];
  try {
    typeRates = JSON.parse(params.input.propertyTypeRatesJson || "{}");
    otherCharges = JSON.parse(params.input.otherChargesJson || "[]");
  } catch {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Invalid JSON charge rates." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("billing_configs").upsert(
    {
      community_id: portal.data.context.communityId,
      currency: params.input.currency.toUpperCase(),
      default_rate_mode: params.input.defaultRateMode,
      base_maintenance_amount: params.input.baseMaintenanceAmount,
      rate_per_sqft: params.input.ratePerSqft,
      property_type_rates: typeRates,
      water_charge: params.input.waterCharge,
      electricity_charge: params.input.electricityCharge,
      parking_charge: params.input.parkingCharge,
      other_charges: otherCharges,
      due_day: params.input.dueDay,
      late_fee_type: params.input.lateFeeType,
      late_fee_value: params.input.lateFeeValue,
      grace_days: params.input.graceDays,
      updated_by: portal.data.context.userId,
    },
    { onConflict: "community_id" }
  );

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not save billing config." },
    };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.finance.config_updated",
    targetType: "billing_config",
  });

  return { ok: true, data: { saved: true } };
}

export async function generateMonthlyBillsForCommunity(params: {
  communitySlug: string;
  billingMonth: string;
}): Promise<ServiceResult<{ createdCount: number }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const [{ data: configRow }, { data: properties }] = await Promise.all([
    admin.from("billing_configs").select("*").eq("community_id", communityId).maybeSingle(),
    admin
      .from("properties")
      .select("id, property_number, property_type, area_sqft")
      .eq("community_id", communityId),
  ]);

  if (!configRow) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Configure billing rates before generating bills.",
      },
    };
  }
  if (!properties || properties.length === 0) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "No properties registered to bill." },
    };
  }

  const config: BillingConfigItem = {
    currency: configRow.currency,
    defaultRateMode: configRow.default_rate_mode,
    baseMaintenanceAmount: Number(configRow.base_maintenance_amount),
    ratePerSqft: Number(configRow.rate_per_sqft),
    propertyTypeRates: (configRow.property_type_rates as Record<string, number>) ?? {},
    waterCharge: Number(configRow.water_charge),
    electricityCharge: Number(configRow.electricity_charge),
    parkingCharge: Number(configRow.parking_charge),
    otherCharges: Array.isArray(configRow.other_charges)
      ? (configRow.other_charges as Array<{ label: string; amount: number }>)
      : [],
    dueDay: configRow.due_day,
    lateFeeType: configRow.late_fee_type,
    lateFeeValue: Number(configRow.late_fee_value),
    graceDays: configRow.grace_days,
  };

  const dueDate = `${params.billingMonth}-${String(config.dueDay).padStart(2, "0")}`;
  let createdCount = 0;

  for (const prop of properties) {
    const breakdown = computeMonthlyBillBreakdown({
      config,
      propertyType: prop.property_type,
      areaSqft: prop.area_sqft !== null ? Number(prop.area_sqft) : null,
    });
    const billNumber = `BILL-${params.billingMonth.replace("-", "")}-${prop.property_number.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10)}-${randomBytes(2).toString("hex").toUpperCase()}`;

    const { error } = await admin.from("maintenance_bills").insert({
      community_id: communityId,
      property_id: prop.id,
      bill_number: billNumber,
      billing_month: params.billingMonth,
      currency: config.currency,
      fixed_amount: breakdown.fixedAmount,
      variable_amount: breakdown.variableAmount,
      water_amount: breakdown.waterAmount,
      electricity_amount: breakdown.electricityAmount,
      parking_amount: breakdown.parkingAmount,
      other_amount: breakdown.otherAmount,
      total_amount: breakdown.totalAmount,
      due_date: dueDate,
      status: "unpaid",
      created_by: portal.data.context.userId,
    });

    if (!error) {
      createdCount += 1;
    }
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.finance.bills_generated",
    targetType: "maintenance_bill",
    metadata: { billingMonth: params.billingMonth, createdCount },
  });

  return { ok: true, data: { createdCount } };
}

export async function recordManualBillPayment(params: {
  communitySlug: string;
  input: z.infer<typeof recordBillPaymentSchema>;
}): Promise<ServiceResult<{ paymentId: string; receiptNumber: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const receiptNumber = `RCPT-${Date.now().toString().slice(-6)}-${randomBytes(2).toString("hex").toUpperCase()}`;
  const amountNormalized = fromMinorUnits(toMinorUnits(params.input.amount));

  const { data, error } = await admin.rpc("record_bill_payment_atomic", {
    p_community_id: portal.data.context.communityId,
    p_bill_id: params.input.billId,
    p_receipt_number: receiptNumber,
    p_idempotency_key: params.input.idempotencyKey,
    p_amount: amountNormalized,
    p_payment_method: params.input.paymentMethod,
    p_reference_number: params.input.referenceNumber ?? "",
    p_notes: params.input.notes ?? "",
    p_actor_id: portal.data.context.userId,
  });

  if (error || !data || !Array.isArray(data) || !data[0]) {
    const msg = error?.message ?? "Payment failed.";
    return {
      ok: false,
      error: {
        code: msg.includes("Duplicate") ? "CONFLICT" : "VALIDATION_ERROR",
        message: msg,
      },
    };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.finance.payment_recorded",
    targetType: "bill_payment",
    targetId: data[0].payment_id,
    metadata: { receiptNumber, amount: amountNormalized },
  });

  return { ok: true, data: { paymentId: data[0].payment_id, receiptNumber } };
}

export async function createBillAdjustment(params: {
  communitySlug: string;
  input: z.infer<typeof createFinancialAdjustmentSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: bill } = await admin
    .from("maintenance_bills")
    .select("id, currency, adjustment_amount")
    .eq("id", params.input.billId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!bill) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Bill not found in this community." },
    };
  }

  const delta = fromMinorUnits(toMinorUnits(params.input.amount));
  const { data: adj, error } = await admin
    .from("financial_adjustments")
    .insert({
      community_id: communityId,
      bill_id: bill.id,
      adjustment_type: params.input.adjustmentType,
      amount: delta,
      currency: bill.currency,
      reason: params.input.reason,
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !adj) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not record adjustment." },
    };
  }

  const nextAdjustment = addMoney([Number(bill.adjustment_amount), delta]);
  await admin
    .from("maintenance_bills")
    .update({ adjustment_amount: nextAdjustment })
    .eq("id", bill.id)
    .eq("community_id", communityId);

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.finance.adjustment_created",
    targetType: "financial_adjustment",
    targetId: adj.id,
    metadata: { adjustmentType: params.input.adjustmentType, delta },
  });

  return { ok: true, data: { id: adj.id } };
}

export async function recordFinancialTransaction(params: {
  communitySlug: string;
  input: z.infer<typeof createFinancialTransactionSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("financial_transactions")
    .insert({
      community_id: portal.data.context.communityId,
      entry_type: params.input.entryType,
      category: params.input.category,
      title: params.input.title,
      vendor_name: params.input.vendorName || null,
      amount: fromMinorUnits(toMinorUnits(params.input.amount)),
      transaction_date: params.input.transactionDate,
      approval_status: "pending",
      reference_number: params.input.referenceNumber || null,
      notes: params.input.notes || null,
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not record transaction." },
    };
  }

  return { ok: true, data: { id: data.id } };
}

export async function decideFinancialTransaction(params: {
  communitySlug: string;
  transactionId: string;
  decision: "approved" | "rejected";
}): Promise<ServiceResult<{ status: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("financial_transactions")
    .update({
      approval_status: params.decision,
      approved_by: portal.data.context.userId,
      approved_at: new Date().toISOString(),
      is_locked: params.decision === "approved",
    })
    .eq("id", params.transactionId)
    .eq("community_id", portal.data.context.communityId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Transaction not found." } };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: `community.finance.transaction_${params.decision}`,
    targetType: "financial_transaction",
    targetId: data.id,
  });

  return { ok: true, data: { status: params.decision } };
}

export async function saveCommunityBudget(params: {
  communitySlug: string;
  input: z.infer<typeof upsertBudgetSchema>;
}): Promise<ServiceResult<{ saved: true }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageFinance) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Finance management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("community_budgets").upsert(
    {
      community_id: portal.data.context.communityId,
      fiscal_year: params.input.fiscalYear,
      category: params.input.category,
      allocated_amount: fromMinorUnits(toMinorUnits(params.input.allocatedAmount)),
    },
    { onConflict: "community_id,fiscal_year,category" }
  );

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to save budget." } };
  }

  return { ok: true, data: { saved: true } };
}
