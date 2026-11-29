import "server-only";
import { cache } from "react";
import { getBackendUrl } from "./server-user";
import type { PlanCatalog } from "./plan-catalog";

// Backend caches the public catalog. No credentials are sent or cached here;
// checkout separately revalidates availability and Dodo pricing before redirect.
export const getPublicPlanCatalog = cache(async (): Promise<PlanCatalog | null> => {
  try {
    const response = await fetch(`${getBackendUrl()}/api/plans`, {
      cache: "no-store", signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const catalog = await response.json() as PlanCatalog;
    return Array.isArray(catalog.plans) && catalog.window_seconds > 0 ? catalog : null;
  } catch {
    return null;
  }
});
