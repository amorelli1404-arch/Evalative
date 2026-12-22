"use client";

import AccountRequests from "../../components/dashboard/AccountRequests";
import WorkspaceTopBar, { WORKSPACE_HEADER_VARS } from "../../components/dashboard/WorkspaceTopBar";
import Footer from "../../components/marketing/Footer";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../components/dashboard/theme";

export default function DemoDashboardMaxPage() {
  return (
    <main style={{ ...WORKSPACE_HEADER_VARS, backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <WorkspaceTopBar />
        <PlanGate condition={(has) => has({ plan: "max" })} planLabel="Max">
          <PremiumDashboard tier="max" />
        </PlanGate>
      </AccountRequests>
      <Footer />
    </main>
  );
}
