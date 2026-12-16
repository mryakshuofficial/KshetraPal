import { z } from "zod";

export const billingConfigSchema = z.object({
  currency: z.string().trim().length(3).default("INR"),
  defaultRateMode: z.enum(["fixed", "per_sqft", "per_property_type"]).default("fixed"),
  baseMaintenanceAmount: z.number().min(0).max(1000000),
  ratePerSqft: z.number().min(0).max(10000).default(0),
  propertyTypeRatesJson: z.string().trim().optional().default("{}"),
  waterCharge: z.number().min(0).max(1000000).default(0),
  electricityCharge: z.number().min(0).max(1000000).default(0),
  parkingCharge: z.number().min(0).max(1000000).default(0),
  otherChargesJson: z.string().trim().optional().default("[]"),
  dueDay: z.number().int().min(1).max(28).default(10),
  lateFeeType: z.enum(["fixed", "percent"]).default("fixed"),
  lateFeeValue: z.number().min(0).max(100000).default(0),
  graceDays: z.number().int().min(0).max(30).default(5),
});

export const generateMonthlyBillsSchema = z.object({
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/, "Billing month must be YYYY-MM"),
});

export const recordBillPaymentSchema = z.object({
  billId: z.string().uuid("Invalid bill ID"),
  amount: z.number().positive("Payment amount must be greater than 0").max(10000000),
  paymentMethod: z.enum(["cash", "bank_transfer", "upi_manual", "cheque", "gateway"]),
  referenceNumber: z.string().trim().max(120).optional().default(""),
  idempotencyKey: z.string().trim().min(8).max(128),
  notes: z.string().trim().max(300).optional().default(""),
});

export const createFinancialAdjustmentSchema = z.object({
  billId: z.string().uuid("Invalid bill ID"),
  adjustmentType: z.enum(["credit_note", "debit_note", "late_fee_waiver", "correction"]),
  amount: z.number().refine((v) => v !== 0, "Adjustment amount cannot be 0"),
  reason: z.string().trim().min(5, "Provide a traceable reason").max(400),
});

export const createFinancialTransactionSchema = z.object({
  entryType: z.enum(["income", "expense", "vendor_payment"]),
  category: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(160),
  vendorName: z.string().trim().max(120).optional().default(""),
  amount: z.number().positive().max(100000000),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  referenceNumber: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(400).optional().default(""),
});

export const approveTransactionSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID"),
  decision: z.enum(["approved", "rejected"]),
});

export const upsertBudgetSchema = z.object({
  fiscalYear: z.string().trim().min(4).max(20),
  category: z.string().trim().min(2).max(80),
  allocatedAmount: z.number().min(0).max(100000000),
});
