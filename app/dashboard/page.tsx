"use client";

import { Protect } from "@clerk/nextjs";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import WorkspacePage from "../../components/dashboard/WorkspacePage";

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
    <WorkspacePage>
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
    </WorkspacePage>
  );
}
