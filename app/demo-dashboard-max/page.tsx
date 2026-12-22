"use client";

import AccountRequests from "../../components/dashboard/AccountRequests";
import { LoadingTopBar } from "../../components/dashboard/WorkspaceTopBar";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../components/dashboard/theme";

export default function DemoDashboardMaxPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <LoadingTopBar />
        <PlanGate condition={(has) => has({ plan: "max" })} planLabel="Max">
          <PremiumDashboard tier="max" />
        </PlanGate>
      </AccountRequests>
      <WorkspaceFooter />
    </main>
  );
}
