export interface EvChargeCalculationInput {
  kwhConsumed: number;
  ratePerKwh: number;
  idleMinutes: number;
  idleFeePerHour: number;
}

export interface EvChargeCalculationResult {
  energyCharge: number;
  idleCharge: number;
  totalComputedFee: number;
}

/**
 * Calculates EV energy + idle fees in integer minor units (paise/cents) before converting
 * to decimal currency to avoid floating-point drift. Never commits ledger charges automatically.
 */
export function calculateEvSessionCharges(
  input: EvChargeCalculationInput
): EvChargeCalculationResult {
  const safeKwh = Math.max(0, Number.isFinite(input.kwhConsumed) ? input.kwhConsumed : 0);
  const safeRate = Math.max(0, Number.isFinite(input.ratePerKwh) ? input.ratePerKwh : 0);
  const safeIdleMins = Math.max(0, Math.trunc(input.idleMinutes));
  const safeIdleRate = Math.max(
    0,
    Number.isFinite(input.idleFeePerHour) ? input.idleFeePerHour : 0
  );

  const energyMinor = Math.round(safeKwh * safeRate * 100);
  const idleMinor = Math.round((safeIdleMins / 60) * safeIdleRate * 100);
  const totalMinor = energyMinor + idleMinor;

  return {
    energyCharge: energyMinor / 100,
    idleCharge: idleMinor / 100,
    totalComputedFee: totalMinor / 100,
  };
}

export function getEvPriorityWeight(tier: string): number {
  switch (tier) {
    case "emergency":
      return 1;
    case "resident_ev":
      return 2;
    default:
      return 3;
  }
}

export function extractTenantSlugFromHost(hostHeader: string | null): string | null {
  if (!hostHeader) return null;
  const host = (hostHeader.split(":")[0] ?? "").trim().toLowerCase();
  if (!host || host === "localhost" || host === "127.0.0.1" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return null;
  }

  const parts = host.split(".");
  if (parts.length < 3) {
    return null;
  }

  const sub = parts[0] ?? "";
  if (!sub || sub === "www" || sub === "app" || sub === "api" || sub === "admin") {
    return null;
  }

  return /^[a-z0-9-]+$/.test(sub) ? sub : null;
}

export function canViewCommunityDocument(params: {
  visibility: "community_all" | "committee_only" | "owner_only" | "restricted_private";
  isOwner: boolean;
  isOperationsAdmin: boolean;
  isSuperAdmin: boolean;
  isActiveMember: boolean;
}): boolean {
  if (params.isSuperAdmin || params.isOperationsAdmin) return true;
  if (params.isOwner) return true;
  return params.visibility === "community_all" && params.isActiveMember;
}

export interface SustainabilityEntry {
  category: "solar" | "rainwater" | "waste" | "water_conservation" | "recycling";
  metricValue: number;
}

export interface GreenSocietyScoreResult {
  scoreOutOf100: number;
  recordedEntriesCount: number;
  categoryCoverage: number;
  breakdown: Record<SustainabilityEntry["category"], { count: number; totalValue: number }>;
  isDataSufficient: boolean;
}

/**
 * Transparent, non-fabricated rule-based Green Society Score:
 * Awards points only when actual community sustainability records exist (up to 20 pts per category).
 */
export function computeGreenSocietyScore(
  entries: ReadonlyArray<SustainabilityEntry>
): GreenSocietyScoreResult {
  const breakdown: GreenSocietyScoreResult["breakdown"] = {
    solar: { count: 0, totalValue: 0 },
    rainwater: { count: 0, totalValue: 0 },
    waste: { count: 0, totalValue: 0 },
    water_conservation: { count: 0, totalValue: 0 },
    recycling: { count: 0, totalValue: 0 },
  };

  for (const item of entries) {
    if (item.metricValue < 0 || !Number.isFinite(item.metricValue)) continue;
    breakdown[item.category].count += 1;
    breakdown[item.category].totalValue += Math.round(item.metricValue * 100) / 100;
  }

  let totalScore = 0;
  let activeCats = 0;

  for (const cat of Object.keys(breakdown) as Array<SustainabilityEntry["category"]>) {
    const stat = breakdown[cat];
    if (stat.count > 0) {
      activeCats += 1;
      // 10 points for tracking the sustainability pillar + up to 10 points for recurring logged records
      totalScore += 10 + Math.min(10, stat.count * 2);
    }
  }

  return {
    scoreOutOf100: Math.min(100, totalScore),
    recordedEntriesCount: entries.length,
    categoryCoverage: activeCats,
    breakdown,
    isDataSufficient: entries.length > 0,
  };
}
