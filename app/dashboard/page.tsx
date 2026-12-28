"use client";

import AccountRequests from "../../components/dashboard/AccountRequests";
import { LoadingTopBar } from "../../components/dashboard/WorkspaceTopBar";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import DashboardWithoutPlan from "../../components/dashboard/DashboardWithoutPlan";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/dashboard/page.tsx
 *
 * An agency's own dashboard, where the site's "Your dashboard" links lead. The
 * account service knows the plan by its older names, "max" and "pro": both open
 * it. Everyone else who is logged in gets what DashboardWithoutPlan decides.
 */
export default function DashboardPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <LoadingTopBar />
        <PlanGate condition={(has) => has({ plan: "max" }) || has({ plan: "pro" })} withoutPlan={<DashboardWithoutPlan />}>
          <PremiumDashboard hasEntrance />
        </PlanGate>
      </AccountRequests>
      <WorkspaceFooter />
    </main>
  );
}
