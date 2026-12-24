"use client";

import { Protect } from "@clerk/nextjs";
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
 * post-checkout redirect both land here. Max subscribers get the Max
 * dashboard, Pro subscribers the Pro one. Everyone else who is logged in gets
 * what DashboardWithoutPlan decides.
 */
export default function DashboardPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <LoadingTopBar />
        <Protect
          condition={(has) => has({ plan: "max" })}
          fallback={
            <PlanGate condition={(has) => has({ plan: "pro" })} withoutPlan={<DashboardWithoutPlan />}>
              <PremiumDashboard tier="pro" hasEntrance />
            </PlanGate>
          }
        >
          <PremiumDashboard tier="max" hasEntrance />
        </Protect>
      </AccountRequests>
      <WorkspaceFooter />
    </main>
  );
}
