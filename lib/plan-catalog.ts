export type PlanOffer = {
  priority_plan?: boolean;
  code: string;
  display_name: string;
  description: string | null;
  price_minor: number;
  currency: string;
  billing_interval: string;
  display_price_label: string | null;
  billing_label: string | null;
  priority_support: boolean;
  queue_weight: number;
  fixed_window_limit: number | null;
  concurrency_limit: number | null;
  products: Array<{ code: string; name: string; fixed_window_limit: number | null; concurrency_limit: number | null }>;
};
export type PublicPlan = PlanOffer & { priority_option?: PlanOffer | null };
export type PlanCatalog = { plans: PublicPlan[]; window_seconds: number; free_generations_per_product?: number; subscription_trial_days?: number };

export function findPlanOffer(catalog: PlanCatalog, code: string, priority = false) {
  const plan = catalog.plans.find((plan) => plan.code === code);
  if (!plan || (priority && !plan.priority_option)) return null;
  return { plan, selected: priority ? plan.priority_option! : plan };
}

export function formatPlanAmount(amount: number, currency: string): string {
  const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const exponent = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amount / 10 ** exponent).replace(/\.0+$/, "");
}

export function planCadence(interval: string): string {
  return ({ month: "/month", year: "/year", quarter: "/quarter", none: "one time" } as Record<string, string>)[interval] || interval;
}
