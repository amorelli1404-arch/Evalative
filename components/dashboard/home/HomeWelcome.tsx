"use client";

/**
 * components/dashboard/home/HomeWelcome.tsx
 *
 * The top of the dashboard: a greeting for the time of day, the person's
 * full name and one sentence on what is really there. The hour, the name and
 * the last visit are only known in the browser, so a neutral heading of the
 * same height stands there until then.
 */

import { useUser } from "@clerk/nextjs";
import { useEffect, useState, type ReactNode, type Ref } from "react";
import type { Notification } from "../../../lib/api/client";
import { countNewSince, homeIntro, recordVisitNow } from "../../../lib/homeIntro";
import { orderUpdates } from "../../../lib/intelligenceFeed";
import { greeting, isFullName } from "../../../lib/profile";
import { COLORS, TYPE } from "../theme";
import { Eyebrow, TextAction } from "../ui";
import { browserStore } from "../usePersistedAssumptions";
import { useNotificationsSource } from "../usePropertyData";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import FloorPlan from "./FloorPlan";
import { useIntelligenceFeed } from "./useIntelligenceFeed";

const NEUTRAL_HEADING = "Your dashboard";
const NO_NOTIFICATIONS: Notification[] = [];

interface Visit {
  now: Date;
  previousAt: string | null;
}

/** The time now and when the visit before this one was; null until mounted and the account is known. */
function useThisVisit(): Visit | null {
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const [visit, setVisit] = useState<Visit | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    const now = new Date();
    setVisit({ now, previousAt: recordVisitNow(browserStore, accountId, now).previousAt });
  }, [isLoaded, accountId]);
  return visit;
}

const formatDay = (date: Date) => date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

interface HomeWelcomeProps {
  headingRef: Ref<HTMLHeadingElement>;
  onOpenProfile: () => void;
  /** The page's own controls, at the foot of the panel. */
  children: ReactNode;
}

export default function HomeWelcome({ headingRef, onOpenProfile, children }: HomeWelcomeProps) {
  const { records, isLoading, isAccountUnavailable } = useWorkspace();
  const { name, isReady } = useProfile();
  const visit = useThisVisit();
  const notifications = useNotificationsSource({ limit: 20 }).data?.notifications ?? NO_NOTIFICATIONS;
  const feed = useIntelligenceFeed(notifications);

  const title = isReady && name ? name : NEUTRAL_HEADING;
  const previousAt = visit?.previousAt ?? null;
  const intro = isLoading || !isReady ? null : homeIntro({ records, isAccountUnavailable, previousAt, newCount: countNewSince(orderUpdates(notifications, feed.items), previousAt) });

  return (
    <header className="ws-panel relative isolate overflow-hidden h-full flex flex-col p-6 md:p-8">
      <FloorPlan />
      <Eyebrow className="">{visit ? `${greeting(visit.now.getHours())}, ${formatDay(visit.now)}` : "Welcome"}</Eyebrow>
      <h2 ref={headingRef} tabIndex={-1} className="mt-4 break-words" style={{ ...TYPE.personName, color: COLORS.ink, outline: "none" }}>
        {/* Keyed, so the name makes its own entrance when it takes the neutral heading's place. */}
        <span key={title} className="ws-enter block">{title}</span>
      </h2>
      {isReady && !isFullName(name) && <p className="mt-2 no-print"><TextAction onClick={onOpenProfile}>Add your full name</TextAction></p>}
      <p className="mt-4 max-w-md" style={{ ...TYPE.body, fontSize: "0.9375rem", color: COLORS.inkMuted, minHeight: `${TYPE.body.lineHeight}em` }}>
        {intro && <span className="ws-enter block">{intro}</span>}
      </p>
      <div className="no-print mt-auto pt-8">{children}</div>
    </header>
  );
}
