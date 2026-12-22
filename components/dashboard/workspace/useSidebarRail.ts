"use client";

/**
 * components/dashboard/workspace/useSidebarRail.ts
 *
 * Whether the sidebar is the icon rail. On a wide screen that is the user's
 * saved choice. Between 1024 and 1279px the analysis needs the room, so it
 * starts as the rail; opening it there lasts for the visit and leaves the
 * saved choice alone.
 */

import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "./WorkspaceProvider";

const NARROW_SCREEN = "(min-width: 1024px) and (max-width: 1279.98px)";
/** Below this the tab bar takes the sidebar's place. */
const SIDEBAR_SCREEN = "(min-width: 1024px)";

function useMediaQuery(media: string): boolean {
  const [isMatch, setIsMatch] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(media);
    const update = () => setIsMatch(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [media]);
  return isMatch;
}

export function useSidebarRail(): { hasSidebar: boolean; isRail: boolean; toggleRail: () => void } {
  const { prefs, updatePrefs } = useWorkspace();
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  const hasSidebar = useMediaQuery(SIDEBAR_SCREEN);
  const [isOpenWhileNarrow, setIsOpenWhileNarrow] = useState(false);

  const toggleRail = useCallback(() => {
    if (isNarrow) setIsOpenWhileNarrow((isOpen) => !isOpen);
    else updatePrefs((current) => ({ ...current, isSidebarCollapsed: !current.isSidebarCollapsed }));
  }, [isNarrow, updatePrefs]);

  return { hasSidebar, isRail: isNarrow ? !isOpenWhileNarrow : prefs.isSidebarCollapsed, toggleRail };
}
