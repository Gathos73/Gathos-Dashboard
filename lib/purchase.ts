const PLAN_CODE = /^[a-z][a-z0-9_]{1,79}$/;
const CHECKOUT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeLoginDestination(returnTo: string | string[] | undefined, plan: string | null, checkout: string | null, priority = false): string {
  if (typeof returnTo === "string" && (returnTo === "/desktop-login" || returnTo === "/desktop-login?resume=1")) return returnTo;
  if (typeof returnTo === "string" && /^\/redeem\/[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(returnTo)) return returnTo;
  return purchaseDestination(plan, checkout, priority);
}

export function selectedPlan(value: string | undefined): string | null {
  return typeof value === "string" && PLAN_CODE.test(value) ? value : null;
}

export function selectedCheckout(value: string | undefined): string | null {
  return typeof value === "string" && CHECKOUT_ID.test(value) ? value : null;
}

export function purchaseDestination(plan: string | null, checkout: string | null = null, priority = false): string {
  if (checkout) return `/checkout/success?checkout=${encodeURIComponent(checkout)}`;
  return plan ? `/checkout?plan=${encodeURIComponent(plan)}${priority ? "&priority=1" : ""}` : "/";
}
