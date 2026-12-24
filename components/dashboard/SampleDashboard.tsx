import AccountRequests from "./AccountRequests";
import PremiumDashboard, { type ViewKey } from "./PremiumDashboard";
import SampleNote from "./SampleNote";

const TIER = { Pro: "pro", Max: "max" } as const;

interface SampleDashboardProps {
  plan: keyof typeof TIER;
  /** What the address opens without a ?view=. Left out, it is the dashboard home. */
  openingView?: ViewKey;
}

/**
 * components/dashboard/SampleDashboard.tsx
 *
 * A dashboard on the sample home, open to everyone: both public samples
 * (/demo-dashboard-pro and /demo-dashboard-max), and /dashboard for somebody
 * without a plan while there is no account service (DashboardWithoutPlan.tsx).
 * The note above it keeps every screenshot honest, and it asks the account
 * service for nothing.
 */
export default function SampleDashboard({ plan, openingView }: SampleDashboardProps) {
  return (
    <>
      <SampleNote plan={plan} />
      <AccountRequests isSample>
        <PremiumDashboard tier={TIER[plan]} openingView={openingView} />
      </AccountRequests>
    </>
  );
}
