"use client";

/**
 * components/dashboard/home/HomeWelcome.tsx
 *
 * The top of the dashboard: whose workspace it is, a greeting for the time
 * of day and one sentence on what is really there. The hour, the name and
 * the last visit are only known in the browser, so a neutral heading of the
 * same height stands there until then.
 */

import { useUser } from "@clerk/nextjs";
import { useEffect, useState, type Ref } from "react";
import type { Notification } from "../../../lib/api/client";
import { countNewSince, homeIntro, recordVisitNow } from "../../../lib/homeIntro";
import { orderUpdates } from "../../../lib/intelligenceFeed";
import { greeting, workspaceTitle } from "../../../lib/profile";
import Avatar from "../personal/Avatar";
import { COLORS, TYPE } from "../theme";
import { browserStore } from "../usePersistedAssumptions";
import { useNotificationsSource } from "../usePropertyData";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { useIntelligenceFeed } from "./useIntelligenceFeed";

const NEUTRAL_HEADING = "Your dashboard";
const NO_NOTIFICATIONS: Notification[] = [];
const AVATAR_PX = 52;

/** The hour now and when the visit before this one was; null until mounted and the account is known. */
function useThisVisit(): { hour: number; previousAt: string | null } | null {
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const [visit, setVisit] = useState<{ hour: number; previousAt: string | null } | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    const now = new Date();
    setVisit({ hour: now.getHours(), previousAt: recordVisitNow(browserStore, accountId, now).previousAt });
  }, [isLoaded, accountId]);
  return visit;
}

export default function HomeWelcome({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const { records, isLoading, isAccountUnavailable } = useWorkspace();
  const { name, isReady, photoUrl } = useProfile();
  const visit = useThisVisit();
  const notifications = useNotificationsSource({ limit: 20 }).data?.notifications ?? NO_NOTIFICATIONS;
  const feed = useIntelligenceFeed(notifications);

  const title = isReady && visit ? greeting(visit.hour, name) : NEUTRAL_HEADING;
  const previousAt = visit?.previousAt ?? null;
  const intro = isLoading || !isReady ? null : homeIntro({ records, isAccountUnavailable, previousAt, newCount: countNewSince(orderUpdates(notifications, feed.items), previousAt) });

  return (
    <header className="flex items-start gap-4">
      <span className="hidden sm:block pt-0.5"><Avatar name={name} photoUrl={photoUrl} size={AVATAR_PX} /></span>
      <div className="min-w-0 flex-1">
        <p className="break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{workspaceTitle(name)}</p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-1 break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink, outline: "none" }}>
          {/* Keyed, so the greeting makes its own entrance when it takes the neutral heading's place. */}
          <span key={title} className="ws-enter block">{title}</span>
        </h2>
        <p className="mt-2 max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted, minHeight: `${TYPE.body.lineHeight}em` }}>
          {intro && <span className="ws-enter block">{intro}</span>}
        </p>
      </div>
    </header>
  );
}
