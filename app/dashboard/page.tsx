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
 * The one place customers are sent: the header's Dashboard link and the
 * post-checkout redirect both land here. Subscribers get their dashboard:
 * Pro and Max are one plan now, so an account that still has "pro" opens it
 * too. Everyone else who is logged in gets what DashboardWithoutPlan decides.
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
