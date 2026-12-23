"use client";

/**
 * components/dashboard/guide/useGuideTrip.ts
 *
 * Takes the reader through the views the Quick guide needs, and back to where
 * they were. Every move is an address of the workspace, so the browser's own
 * Back and Forward keep working.
 */

import { useCallback, useEffect, useRef } from "react";
import { buildViewHref } from "../../../lib/viewUrl";
import type { GuideStep } from "../../../lib/quickGuide";
import type { WorkspaceViewKey } from "../../../lib/workspaceNav";
import { openAddress, scrollBackTo } from "./guideDom";

/** The view and the decision that are open, whatever part of the page the address points at. */
const place = (): string => `${window.location.pathname}${window.location.search}`;

interface Trip {
  /** Where the reader was, as an address and a height on the page. */
  from: string;
  scrollY: number;
  /** Where the step on screen was shown. */
  at: string;
  /** The last place the guide itself opened. */
  opened: string | null;
}

const NO_TRIP: Trip = { from: "", scrollY: 0, at: "", opened: null };

export interface GuideTrip {
  begin: () => void;
  /** Opens the view a step is on; a step without one stays where the reader is. */
  goTo: (view: GuideStep["view"]) => void;
  /** Back to where the reader was, unless they have gone somewhere else themselves. */
  goHome: () => void;
}

/** `onLeave`: the browser's own Back or Forward has taken the reader away from the step. */
export function useGuideTrip(isGuiding: boolean, openingView: WorkspaceViewKey | undefined, onLeave: () => void): GuideTrip {
  const trip = useRef<Trip>(NO_TRIP);
  const leave = useRef(onLeave);
  leave.current = onLeave;

  useEffect(() => {
    if (!isGuiding) return undefined;
    // The guide's own moves announce themselves with an event of the page's making.
    const handle = (event: PopStateEvent) => { if (event.isTrusted && place() !== trip.current.at) leave.current(); };
    window.addEventListener("popstate", handle);
    return () => window.removeEventListener("popstate", handle);
  }, [isGuiding]);

  const begin = useCallback(() => {
    trip.current = { from: place(), scrollY: window.scrollY, at: place(), opened: null };
  }, []);
  const goTo = useCallback((view: GuideStep["view"]) => {
    if (view !== null) {
      const { pathname, search } = window.location;
      openAddress(buildViewHref({ pathname, search, hash: "" }, view.key, openingView, view.decision ?? null));
    }
    trip.current = { ...trip.current, at: place(), opened: view === null ? trip.current.opened : place() };
  }, [openingView]);
  const goHome = useCallback(() => {
    const { from, scrollY, opened } = trip.current;
    if (opened === null || opened === from || place() !== opened) return;
    openAddress(from);
    scrollBackTo(scrollY);
  }, []);

  return { begin, goTo, goHome };
}
