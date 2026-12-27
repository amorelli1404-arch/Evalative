"use client";

import { isApiConfigured } from "../../lib/api/config";
import PremiumDashboard from "./PremiumDashboard";
import SampleDashboard from "./SampleDashboard";

/**
 * components/dashboard/DashboardWithoutPlan.tsx
 *
 * /dashboard for somebody who is logged in without a plan: their own
 * dashboard, where a property can be added by its address. While the site has no
 * address for the account service there is nothing to look up, so it is the
 * public sample.
 *
 * Nothing is bought on the site, so every account opens the full dashboard. How
 * many properties it can look up is the service's own rule: one without a plan
 * (evalative-backend, users.max_properties). This is the place that decides
 * what an account without a plan opens.
 */
export default function DashboardWithoutPlan() {
  if (!isApiConfigured()) return <SampleDashboard />;
  return <PremiumDashboard hasEntrance />;
}
