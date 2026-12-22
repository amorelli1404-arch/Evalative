"use client";

import AccountRequests from "../../components/dashboard/AccountRequests";
import { LoadingTopBar } from "../../components/dashboard/WorkspaceTopBar";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../components/dashboard/theme";

export default function DemoDashboardProPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <LoadingTopBar />
        <PlanGate condition={(has) => has({ plan: "pro" }) || has({ plan: "max" })} planLabel="Pro">
          <PremiumDashboard tier="pro" />
        </PlanGate>
      </AccountRequests>
      <WorkspaceFooter />
    </main>
  );
}
