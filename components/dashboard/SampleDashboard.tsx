import AccountRequests from "./AccountRequests";
import PremiumDashboard, { type ViewKey } from "./PremiumDashboard";
import SampleNote from "./SampleNote";

interface SampleDashboardProps {
  /** What the address opens without a ?view=. Left out, it is the Dashboard. */
  openingView?: ViewKey;
}

/**
 * components/dashboard/SampleDashboard.tsx
 *
 * A dashboard with a sample agency in it, open to everyone: the public sample
 * (/demo-dashboard-max), and /dashboard for somebody
 * without a plan while there is no account service (DashboardWithoutPlan.tsx).
 * The note above it keeps every screenshot honest, and it asks the account
 * service for nothing.
 */
export default function SampleDashboard({ openingView }: SampleDashboardProps) {
  return (
    <>
      <SampleNote />
      <AccountRequests isSample>
        <PremiumDashboard openingView={openingView} />
      </AccountRequests>
    </>
  );
}
