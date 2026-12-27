import type { Metadata } from "next";
import SampleDashboard from "../../components/dashboard/SampleDashboard";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import { COLORS } from "../../components/dashboard/theme";
import { pageMetadata } from "../../lib/site";

/**
 * app/sample-dashboard/page.tsx
 *
 * The public sample of the agency dashboard, open to everyone without an
 * account. Its clients, listings and figures are made up, and the note above
 * it says so in every screenshot. The older addresses lead here
 * (next.config.js).
 */

export const metadata: Metadata = pageMetadata({
  title: "Sample dashboard for real estate agencies",
  description: "Open the Evalative dashboard with a sample agency in it: clients, listings, valuations and a listing presentation. All sample data, no account needed.",
  path: "/sample-dashboard",
});

export default function SampleDashboardPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <SampleDashboard />
      <WorkspaceFooter />
    </main>
  );
}
