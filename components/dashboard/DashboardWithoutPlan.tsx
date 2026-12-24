"use client";

import { isApiConfigured } from "../../lib/api/config";
import PremiumDashboard, { type DashboardTier } from "./PremiumDashboard";
import SampleDashboard from "./SampleDashboard";

/**
 * Plans are not on sale, and both dashboards are free to use (app/pricing).
 * How many homes an account can look up is the service's own rule: one
 * without a plan (evalative-backend, users.max_properties). When plans go on
 * sale, this is the line that decides what a free account opens.
 */
const TIER_WITHOUT_PLAN: DashboardTier = "max";

/**
 * components/dashboard/DashboardWithoutPlan.tsx
 *
 * /dashboard for somebody who is logged in without a plan: their own
 * dashboard, where a home can be added by its address. While the site has no
 * address for the account service there is nothing to look up, so it is the
 * public sample, on the page the homepage opens it on.
 */
export default function DashboardWithoutPlan() {
  if (!isApiConfigured()) return <SampleDashboard plan="Max" openingView="capital_decision" />;
  return <PremiumDashboard tier={TIER_WITHOUT_PLAN} hasEntrance />;
}
