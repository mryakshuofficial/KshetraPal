import type { ServiceError } from "@/types/result";

const ERROR_STATUS_MAP: Record<ServiceError["code"], number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 400,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export function serviceErrorStatus(code: ServiceError["code"]): number {
  return ERROR_STATUS_MAP[code];
}
