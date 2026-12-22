import type { Metadata } from "next";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import WorkspacePage, { SampleNote } from "../../components/dashboard/WorkspacePage";

/**
 * app/demo-dashboard-max/page.tsx
 *
 * The public sample Max dashboard. It only shows sample data, so it is not
 * plan-gated (paid plans aren't on sale; the real /dashboard stays gated).
 * The note above it keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample Max dashboard",
  description: "Explore the Max dashboard on a fixed sample home. All figures are sample data.",
  alternates: { canonical: "/demo-dashboard-max" },
};

export default function DemoDashboardMaxPage() {
  return (
    <WorkspacePage>
      <SampleNote plan="Max" />
      <PremiumDashboard tier="max" />
    </WorkspacePage>
  );
}
