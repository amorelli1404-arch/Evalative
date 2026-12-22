"use client";

import AccountRequests from "../../components/dashboard/AccountRequests";
import WorkspaceTopBar, { WORKSPACE_HEADER_VARS } from "../../components/dashboard/WorkspaceTopBar";
import Footer from "../../components/marketing/Footer";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../components/dashboard/theme";

export default function DemoDashboardProPage() {
  return (
    <main style={{ ...WORKSPACE_HEADER_VARS, backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <WorkspaceTopBar />
        <PlanGate condition={(has) => has({ plan: "pro" }) || has({ plan: "max" })} planLabel="Pro">
          <PremiumDashboard tier="pro" />
        </PlanGate>
      </AccountRequests>
      <Footer />
    </main>
  );
}
