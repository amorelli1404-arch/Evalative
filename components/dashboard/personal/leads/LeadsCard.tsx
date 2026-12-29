"use client";

/**
 * components/dashboard/personal/leads/LeadsCard.tsx
 *
 * The card of the lead settings while they are on their way, when they could
 * not be read, and once they are here. It is there from the start, so a link
 * to it finds it. A service without leads gets no card.
 */

import type { ReactNode } from "react";
import { isNotSwitchedOn } from "../../../../lib/accountAccess";
import { ApiError, describeRequestError } from "../../../../lib/api/client";
import { useLeadSettings } from "../../../../lib/api/hooks";
import type { LeadSettings } from "../../../../lib/api/leads";
import { WORKSPACE_ANCHORS } from "../../../../lib/workspaceNav";
import { ErrorState, Skeleton } from "../../states";
import Part from "../Part";

const NOT_FOUND = 404;

/** What both cards of the lead settings are given. */
export interface LeadsPartProps {
  agencyId: string;
  saved: string | null;
  onStatus: (text: string | null) => void;
}

interface LeadsCardProps extends Pick<LeadsPartProps, "agencyId" | "saved"> {
  title: string;
  description: string;
  children: (settings: LeadSettings) => ReactNode;
}

export default function LeadsCard({ agencyId, saved, title, description, children }: LeadsCardProps) {
  const { settings, error, refresh } = useLeadSettings(agencyId);
  if (settings === undefined && (isNotSwitchedOn(error) || (error instanceof ApiError && error.status === NOT_FOUND))) return null;
  return (
    <Part id={WORKSPACE_ANCHORS.leadsSettings} title={title} description={description} saved={saved}>
      {settings !== undefined ? children(settings) : error ? (
        <ErrorState message="Your lead settings could not be loaded." onRetry={() => void refresh()}>{describeRequestError(error)}</ErrorState>
      ) : <Skeleton label="Loading your lead settings" variant="rows" rows={3} />}
    </Part>
  );
}
