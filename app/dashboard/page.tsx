"use client";

import { Protect } from "@clerk/nextjs";
import AccountRequests from "../../components/dashboard/AccountRequests";
import WorkspaceTopBar, { WORKSPACE_HEADER_VARS } from "../../components/dashboard/WorkspaceTopBar";
import Footer from "../../components/marketing/Footer";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/dashboard/page.tsx
 *
 * The one place subscribers are sent: the header's Dashboard link and the
 * post-checkout redirect both land here. Max subscribers get the Max
 * dashboard, Pro subscribers the Pro one, and everyone else is pointed at
 * the pricing page.
 */
export default function DashboardPage() {
  return (
    <main style={{ ...WORKSPACE_HEADER_VARS, backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <WorkspaceTopBar />
        <Protect
          condition={(has) => has({ plan: "max" })}
          fallback={
            <PlanGate condition={(has) => has({ plan: "pro" })} planLabel="Pro">
              <PremiumDashboard tier="pro" />
            </PlanGate>
          }
        >
          <PremiumDashboard tier="max" />
        </Protect>
      </AccountRequests>
      <Footer />
    </main>
  );
}
