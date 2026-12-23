"use client";

import { Protect } from "@clerk/nextjs";
import AccountRequests from "../../components/dashboard/AccountRequests";
import { LoadingTopBar } from "../../components/dashboard/WorkspaceTopBar";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import SampleDashboard from "../../components/dashboard/SampleDashboard";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/dashboard/page.tsx
 *
 * The one place customers are sent: the header's Dashboard link and the
 * post-checkout redirect both land here. Max subscribers get the Max
 * dashboard, Pro subscribers the Pro one. Paid plans are not on sale yet, so
 * everyone else who is logged in gets the sample Max dashboard, on the page
 * the homepage opens it on. It is the public one: no plan is given away.
 */
export default function DashboardPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <AccountRequests>
        <LoadingTopBar />
        <Protect
          condition={(has) => has({ plan: "max" })}
          fallback={
            <PlanGate condition={(has) => has({ plan: "pro" })} sample={<SampleDashboard plan="Max" openingView="capital_decision" />}>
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
