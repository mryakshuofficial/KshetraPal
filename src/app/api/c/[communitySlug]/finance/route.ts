import { z } from "zod";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import {
  approveTransactionSchema,
  billingConfigSchema,
  createFinancialAdjustmentSchema,
  createFinancialTransactionSchema,
  generateMonthlyBillsSchema,
  recordBillPaymentSchema,
  upsertBudgetSchema,
} from "@/schemas/finance";
import {
  createBillAdjustment,
  decideFinancialTransaction,
  generateMonthlyBillsForCommunity,
  recordFinancialTransaction,
  recordManualBillPayment,
  saveBillingConfig,
  saveCommunityBudget,
} from "@/services/finance.service";

const financeActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save_config"), payload: billingConfigSchema }),
  z.object({ action: z.literal("generate_bills"), payload: generateMonthlyBillsSchema }),
  z.object({ action: z.literal("record_payment"), payload: recordBillPaymentSchema }),
  z.object({ action: z.literal("create_adjustment"), payload: createFinancialAdjustmentSchema }),
  z.object({ action: z.literal("record_transaction"), payload: createFinancialTransactionSchema }),
  z.object({ action: z.literal("approve_transaction"), payload: approveTransactionSchema }),
  z.object({ action: z.literal("save_budget"), payload: upsertBudgetSchema }),
]);

interface RouteContext {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const parsed = await parseValidatedPostBody(request, "comm-finance", financeActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { communitySlug } = await context.params;
  const body = parsed.data;

  switch (body.action) {
    case "save_config":
      return jsonFromServiceResult(await saveBillingConfig({ communitySlug, input: body.payload }));
    case "generate_bills":
      return jsonFromServiceResult(
        await generateMonthlyBillsForCommunity({
          communitySlug,
          billingMonth: body.payload.billingMonth,
        }),
        201
      );
    case "record_payment":
      return jsonFromServiceResult(
        await recordManualBillPayment({ communitySlug, input: body.payload }),
        201
      );
    case "create_adjustment":
      return jsonFromServiceResult(
        await createBillAdjustment({ communitySlug, input: body.payload }),
        201
      );
    case "record_transaction":
      return jsonFromServiceResult(
        await recordFinancialTransaction({ communitySlug, input: body.payload }),
        201
      );
    case "approve_transaction":
      return jsonFromServiceResult(
        await decideFinancialTransaction({
          communitySlug,
          transactionId: body.payload.transactionId,
          decision: body.payload.decision,
        })
      );
    case "save_budget":
      return jsonFromServiceResult(
        await saveCommunityBudget({ communitySlug, input: body.payload })
      );
  }
}
