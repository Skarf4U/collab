import {
  getPlanEntitlements,
  type PlanEntitlements,
  type PlanId,
} from "@/lib/marketing/plans";

export { getPlanEntitlements };
export type { PlanEntitlements, PlanId };

/**
 * Soft internal ceiling for fair-use (Team) proposal volume. Not customer
 * facing — used only for abuse monitoring/alerting, never to block submissions.
 */
export const FAIR_USE_SOFT_CEILING = 1000;

/** Whether billing gates are actively enforced (off by default in dev). */
export function billingEnforcementEnabled(): boolean {
  return process.env.BILLING_ENFORCEMENT === "true";
}
