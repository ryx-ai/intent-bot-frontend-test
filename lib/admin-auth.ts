import { ApiError } from "./api";

export const TWO_STEP_SETUP_REQUIRED_CODE = "two_step_setup_required";
export const ADMIN_SECURITY_PATH = "/workspace/admin/security";
export const DEFAULT_ADMIN_HOME = "/workspace/admin/tenants";
const RETURN_PATH_STORAGE_KEY = "ryx_admin_two_step_return_to";

export type AdminErrorState =
  | { kind: "two_step_setup_required" }
  | { kind: "forbidden"; message: string }
  | { kind: "unauthorized"; message: string }
  | { kind: "error"; message: string };

/**
 * Match only the structured backend 403 `two_step_setup_required` response.
 * Never treats generic 403 permission errors as a 2FA setup requirement.
 */
export function isTwoStepSetupRequiredError(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status !== 403) {
    return false;
  }
  return (
    err.rawDetail === TWO_STEP_SETUP_REQUIRED_CODE ||
    err.detail === TWO_STEP_SETUP_REQUIRED_CODE
  );
}

/**
 * Classify API errors on Super Admin pages into distinct handling paths:
 * - `two_step_setup_required` (403 with exact code)
 * - genuine role/permission failure (other 403s)
 * - session expiry / invalid auth (401)
 * - network or other API failures
 */
export function classifyAdminError(
  err: unknown,
  options: {
    fallback: string;
    forbiddenMessage?: string;
    unauthorizedMessage?: string;
  },
): AdminErrorState {
  if (!(err instanceof ApiError)) {
    return { kind: "error", message: "Network error. Check your connection." };
  }
  if (isTwoStepSetupRequiredError(err)) {
    return { kind: "two_step_setup_required" };
  }
  if (err.status === 401) {
    return {
      kind: "unauthorized",
      message: options.unauthorizedMessage ?? "Your session has expired. Please sign in again.",
    };
  }
  if (err.status === 403) {
    return {
      kind: "forbidden",
      message: options.forbiddenMessage ?? "Access denied. Super Admin role required.",
    };
  }
  return {
    kind: "error",
    message: typeof err.detail === "string" && err.detail ? err.detail : options.fallback,
  };
}

/**
 * Validate a post-2FA return destination so we only navigate to safe,
 * non-security `/workspace/admin/*` routes and never create redirect loops.
 */
export function sanitizeAdminReturnPath(path: string | null | undefined): string {
  if (!path || typeof path !== "string") {
    return DEFAULT_ADMIN_HOME;
  }
  const trimmed = path.trim();
  if (
    !trimmed.startsWith("/workspace/admin/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return DEFAULT_ADMIN_HOME;
  }
  const pathname = trimmed.split("?")[0]?.split("#")[0] ?? "";
  if (pathname === ADMIN_SECURITY_PATH || pathname.startsWith(`${ADMIN_SECURITY_PATH}/`)) {
    return DEFAULT_ADMIN_HOME;
  }
  return trimmed;
}

function isStorableAdminDestination(path: string | null | undefined): path is string {
  if (!path) return false;
  const pathname = path.trim().split("?")[0]?.split("#")[0] ?? "";
  return (
    path.trim().startsWith("/workspace/admin/") &&
    !path.trim().startsWith("//") &&
    !path.includes("\\") &&
    pathname !== ADMIN_SECURITY_PATH &&
    !pathname.startsWith(`${ADMIN_SECURITY_PATH}/`)
  );
}

export function rememberAdminReturnPath(path: string): void {
  if (typeof window === "undefined") return;
  if (!isStorableAdminDestination(path)) return;
  try {
    window.sessionStorage.setItem(RETURN_PATH_STORAGE_KEY, path.trim());
  } catch {
    // Ignore storage access errors (private mode / restricted storage).
  }
}

export function peekAdminReturnPath(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY);
    return isStorableAdminDestination(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function clearAdminReturnPath(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(RETURN_PATH_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function buildSecuritySetupUrl(currentPathWithSearch: string): string {
  if (isStorableAdminDestination(currentPathWithSearch)) {
    rememberAdminReturnPath(currentPathWithSearch);
    return `${ADMIN_SECURITY_PATH}?next=${encodeURIComponent(currentPathWithSearch)}`;
  }
  return ADMIN_SECURITY_PATH;
}
