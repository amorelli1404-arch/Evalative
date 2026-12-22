import type { Metadata } from "next";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import WorkspacePage, { SampleNote } from "../../components/dashboard/WorkspacePage";

/**
 * app/demo-dashboard-pro/page.tsx
 *
 * The public sample Pro dashboard. It only shows sample data, so it is not
 * plan-gated (paid plans aren't on sale; the real /dashboard stays gated).
 * The note above it keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample Pro dashboard",
  description: "Explore the Pro dashboard on a fixed sample home. All figures are sample data.",
  alternates: { canonical: "/demo-dashboard-pro" },
};

export default function DemoDashboardProPage() {
  return (
    <WorkspacePage>
      <SampleNote plan="Pro" />
      <PremiumDashboard tier="pro" />
    </WorkspacePage>
  );
}
