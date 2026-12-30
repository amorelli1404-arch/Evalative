"use client";

/** components/dashboard/profit/OwnersOnly.tsx: why a page for an agency's owners has nothing for this person: no owner, no agency, or an account that is not here yet. */

import { useAccountService } from "../../../lib/api/accountService";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState, ErrorState, LoadingState } from "../states";
import { PrimaryButton } from "../ui";

interface OwnersOnlyProps extends Pick<PanelProps, "onNavigate"> {
  /** The page by its name. */
  page: string;
  hasAgency: boolean;
  /** One sentence on what is on it, for a colleague who is no owner. */
  shows: string;
  /** One sentence for a visitor of the demo. */
  inOwn: string;
  /** What is being loaded, such as "deals". */
  waitingFor: string;
}

export default function OwnersOnly({ page, hasAgency, shows, inOwn, waitingFor, onNavigate }: OwnersOnlyProps) {
  const { isOn } = useAccountService();
  const { isReady } = useAgency();
  const { state, problem, retry } = useAgencyAccount();
  if (hasAgency) return <Card><EmptyState title="Only owners see this page">{shows} An owner of your agency can open it.</EmptyState></Card>;
  // The sample's records are there once it is read.
  if (!isOn && !isReady) return <WaitingForAccount what={waitingFor} isKeptHere={false} />;
  if (!isOn) return <Card><EmptyState title={`${page} needs your agency's workspace`}>{inOwn}</EmptyState></Card>;
  if (state === null) return problem === null ? <LoadingState label="Loading your agency" /> : <ErrorState message="Your agency could not be loaded." onRetry={retry}>{problem}</ErrorState>;
  return <Card><EmptyState title={`${page} needs an agency workspace`} action={<PrimaryButton onClick={() => onNavigate("profile")}>Open Settings</PrimaryButton>}>Set up your agency in Settings first. Its owners then see this page.</EmptyState></Card>;
}
