export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, BucketEntry>();

/**
 * Lightweight sliding-bucket rate limiter for auth and onboarding routes.
 * Note: In multi-isolate edge deployments (e.g. Cloudflare Workers), replace or back
 * this store with Cloudflare KV / Durable Objects / Rate Limiting bindings.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitDecision {
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const nextReset = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAt: nextReset });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: nextReset };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function resetRateLimitStoreForTests(): void {
  memoryBuckets.clear();
}

export function extractClientKey(headers: Headers, scope: string): string {
  const forwarded = headers.get("x-forwarded-for");
  const realIp = headers.get("cf-connecting-ip") ?? headers.get("x-real-ip");
  const rawIp = forwarded?.split(",")[0]?.trim() || realIp || "unknown";
  return `${scope}:${rawIp}`;
}

/**
 * Produces a SHA-256 hex digest using Web Crypto (Edge & Node compatible).
 */
export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
