export const DESKTOP_CALLBACK = "gathos://auth/callback";
export const DESKTOP_SOURCE = "desktop-mac";
export const DESKTOP_TRANSACTION_KEY = "gathos_desktop_login_v1";
export const DESKTOP_TRANSACTION_TTL_MS = 10 * 60 * 1000;
export const DESKTOP_RESUME_PATH = "/desktop-login?resume=1";
export const DESKTOP_LOGIN_RETURN_TO = `/login?returnTo=${encodeURIComponent(DESKTOP_RESUME_PATH)}`;

export type DesktopRequest = {
  callbackUrl: typeof DESKTOP_CALLBACK;
  state: string;
  source: typeof DESKTOP_SOURCE;
};

export type DesktopTransaction = DesktopRequest & { createdAt: number };
export type SearchValue = string | string[] | undefined;
export type SearchParameters = Record<string, SearchValue>;

export function validateDesktopRequest(parameters: SearchParameters): DesktopRequest | null {
  const keys = Object.keys(parameters);
  if (keys.length !== 3 || keys.some((key) => !["callback_url", "state", "source"].includes(key))) return null;
  const callbackUrl = parameters.callback_url;
  const state = parameters.state;
  const source = parameters.source;
  if (typeof callbackUrl !== "string" || typeof state !== "string" || typeof source !== "string") return null;
  if (callbackUrl !== DESKTOP_CALLBACK || source !== DESKTOP_SOURCE || state.length < 16 || state.length > 512) return null;
  return { callbackUrl: DESKTOP_CALLBACK, state, source: DESKTOP_SOURCE };
}

export function isDesktopResumeQuery(parameters: SearchParameters): boolean {
  return Object.keys(parameters).length === 1 && parameters.resume === "1";
}

export function safeDashboardReturnTo(value: SearchValue): string | null {
  if (typeof value !== "string") return null;
  if (value === "/desktop-login" || value === DESKTOP_RESUME_PATH) return value;
  return null;
}

export function trustedOAuthReturnTo(destination: string, dashboardOrigin: string): string | null {
  const safeDestination = safeDashboardReturnTo(destination);
  if (!safeDestination) return null;
  try {
    const origin = new URL(dashboardOrigin);
    const target = new URL(`${origin.toString().replace(/\/+$/, '')}${safeDestination}`);
    if (target.origin !== origin.origin || target.protocol !== "https:" && origin.hostname !== "localhost") return null;
    return target.toString();
  } catch {
    return null;
  }
}

export function validateDesktopRedirect(value: unknown, expectedState: string): value is string {
  if (typeof value !== "string" || !value.startsWith(`${DESKTOP_CALLBACK}?`)) return false;
  try {
    const url = new URL(value);
    const keys = [...new Set(url.searchParams.keys())];
    return url.protocol === "gathos:"
      && url.host === "auth"
      && url.pathname === "/callback"
      && !url.username
      && !url.password
      && !url.hash
      && keys.length === 2
      && keys.every((key) => key === "state" || key === "code")
      && url.searchParams.getAll("state").length === 1
      && url.searchParams.get("state") === expectedState
      && url.searchParams.getAll("code").length === 1
      && Boolean(url.searchParams.get("code")?.trim());
  } catch {
    return false;
  }
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function storeDesktopTransaction(storage: StorageLike, request: DesktopRequest, now = Date.now()): DesktopTransaction {
  const transaction = { ...request, createdAt: now };
  storage.setItem(DESKTOP_TRANSACTION_KEY, JSON.stringify(transaction));
  return transaction;
}

export type RestoredTransaction =
  | { status: "ready"; transaction: DesktopTransaction }
  | { status: "missing" | "invalid" | "expired" };

export function restoreDesktopTransaction(storage: StorageLike, now = Date.now()): RestoredTransaction {
  const raw = storage.getItem(DESKTOP_TRANSACTION_KEY);
  if (!raw) return { status: "missing" };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const request = validateDesktopRequest({
      callback_url: parsed.callbackUrl as string,
      state: parsed.state as string,
      source: parsed.source as string,
    });
    const validShape = Object.keys(parsed).length === 4
      && Object.keys(parsed).every((key) => ["callbackUrl", "state", "source", "createdAt"].includes(key));
    if (!request || !validShape || !Number.isSafeInteger(parsed.createdAt) || Number(parsed.createdAt) <= 0 || Number(parsed.createdAt) > now + 30_000) {
      storage.removeItem(DESKTOP_TRANSACTION_KEY);
      return { status: "invalid" };
    }
    const transaction = { ...request, createdAt: Number(parsed.createdAt) };
    if (now - transaction.createdAt > DESKTOP_TRANSACTION_TTL_MS) {
      storage.removeItem(DESKTOP_TRANSACTION_KEY);
      return { status: "expired" };
    }
    return { status: "ready", transaction };
  } catch {
    storage.removeItem(DESKTOP_TRANSACTION_KEY);
    return { status: "invalid" };
  }
}

export function clearDesktopTransaction(storage: StorageLike): void {
  storage.removeItem(DESKTOP_TRANSACTION_KEY);
}
