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
 * The paid plan is not on sale, so a free account opens the full dashboard
 * (app/pricing). How many properties it can look up is the service's own rule: one
 * without a plan (evalative-backend, users.max_properties). When the plan goes
 * on sale, this is the place that decides what a free account opens.
 */
export default function DashboardWithoutPlan() {
  if (!isApiConfigured()) return <SampleDashboard />;
  return <PremiumDashboard hasEntrance />;
}
