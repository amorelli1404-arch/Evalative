import type { Metadata } from "next";
import AccountRequests from "../../components/dashboard/AccountRequests";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import SampleNote from "../../components/dashboard/SampleNote";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/demo-dashboard-max/page.tsx
 *
 * The public sample Max dashboard. It opens on a sample home, so it is not
 * plan-gated (paid plans aren't on sale; the real /dashboard stays gated).
 * The note above it keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample Max dashboard",
  description: "Try the Max dashboard with a sample home or your own numbers. Market figures are samples.",
  alternates: { canonical: "/demo-dashboard-max" },
};

export default function DemoDashboardMaxPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <SampleNote plan="Max" />
      <AccountRequests isSample>
        <PremiumDashboard tier="max" />
      </AccountRequests>
      <WorkspaceFooter />
    </main>
  );
}
