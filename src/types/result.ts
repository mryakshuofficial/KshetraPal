/**
 * Standard discriminated result envelope for server/service operations.
 */
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: ServiceError };

export interface ServiceError {
  code:
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "VALIDATION_ERROR"
    | "CONFLICT"
    | "RATE_LIMITED"
    | "INTERNAL_ERROR";
  message: string;
}
