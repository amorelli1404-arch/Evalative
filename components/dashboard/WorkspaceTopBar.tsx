"use client";

/**
 * components/dashboard/WorkspaceTopBar.tsx
 *
 * The bar at the top of the workspace. Inside the workspace it also holds
 * the sidebar control, the search field and the Quick guide's button, and
 * leaves the logo to the sidebar on wide screens; on its own (while the account loads, or on the
 * log-in screen) it shows the logo. The account controls are
 * Clerk's own, and nothing here changes how signing in works.
 */

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type RefObject } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import BrandWordmark from "../BrandWordmark";
import GuideIcon from "./guide/GuideIcon";
import { AskBarButton } from "../assistant/AskButton";
import guideStyles from "./guide/quickGuide.module.css";
import { Icon } from "./workspace/icons";
import { COLORS, TYPE } from "./theme";
import { UPDATES_ANCHOR } from "./UpdatesPanel";
import { useNotificationsSource } from "./usePropertyData";

const LINK_STYLE: CSSProperties = { ...TYPE.body, color: COLORS.inkMuted };

/** Two seconds or so, for a home page that is still loading. */
const UPDATES_WAIT_FRAMES = 120;

/**
 * Opens the dashboard home at its updates list. On a workspace page it
 * switches view in place (the shell follows the address on popstate);
 * anywhere else it loads the dashboard.
 */
function openUpdates() {
  const onWorkspace = document.getElementById("workspace-content") !== null;
  if (!onWorkspace) {
    window.location.assign(`/dashboard?view=home#${UPDATES_ANCHOR}`);
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("view", "home");
  url.hash = UPDATES_ANCHOR;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
  let tries = 0;
  const scroll = () => {
    const target = document.getElementById(UPDATES_ANCHOR);
    if (target) target.scrollIntoView({ block: "start" });
    else if (tries++ < UPDATES_WAIT_FRAMES) window.requestAnimationFrame(scroll);
  };
  window.requestAnimationFrame(scroll);
}

/** A bell with the unread count. Hidden when the updates cannot be read, so it never promises a list that is not there. */
function UpdatesBell({ onOpen }: { onOpen?: () => void }) {
  const updates = useNotificationsSource({ limit: 20 });
  if (updates.source !== "live") return null;
  const unread = updates.data?.unread_count ?? 0;
  return (
    <button
      type="button"
      onClick={() => { onOpen?.(); openUpdates(); }}
      aria-label={unread > 0 ? `Updates, ${unread} new` : "Updates, none new"}
      className="ws-icon-button relative"
      style={{ width: 36, height: 36, color: unread > 0 ? COLORS.ink : undefined }}
    >
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5" />
        <path d="M10 19.5a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 min-w-[16px] h-4 px-1 inline-flex items-center justify-center text-[14px] font-semibold tabular-nums"
          style={{ backgroundColor: COLORS.accent, color: COLORS.canvas, borderRadius: 8 }}
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

/** The way to add a home from any page. */
/** Outlined once there is a home on show, which then comes first. */
export function AddHomeButton({ onClick, isQuiet, className }: { onClick: () => void; isQuiet: boolean; className: string }) {
  return (
    <button type="button" onClick={onClick} className={`${isQuiet ? "ws-secondary" : "ws-primary"} h-11 shrink-0 items-center justify-center gap-2 pl-3 pr-4 text-[14px] whitespace-nowrap ${className}`} style={{ fontWeight: 600, ...(isQuiet ? { color: COLORS.accent } : { color: COLORS.canvas, backgroundColor: COLORS.accent }) }}>
      <Icon name="plus" size={18} />
      Add a home
    </button>
  );
}

interface WorkspaceControls {
  /** Null where an address cannot be looked up. */
  onAddHome: (() => void) | null;
  hasHome: boolean;
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onSearch: () => void;
  /** Puts the updates list back on the home page if the reader has hidden it. */
  onShowUpdates: () => void;
  onGuide: () => void;
  /** Gets the keyboard back when the guide ends. */
  guideButtonRef: RefObject<HTMLButtonElement>;
}

function SidebarToggle({ isSidebarCollapsed, onToggleSidebar }: WorkspaceControls) {
  const label = isSidebarCollapsed ? "Expand the sidebar" : "Collapse the sidebar";
  return (
    <button type="button" onClick={onToggleSidebar} aria-label={label} title={label} className="ws-icon-button ws-sidebar-toggle" style={{ width: 40, height: 40 }}>
      <Icon name="sidebar" size={18} />
    </button>
  );
}

/** The keys that open search, as this computer writes them. Known once mounted, so the server's guess is never flagged as a mismatch. */
function SearchShortcut() {
  const [isMac, setIsMac] = useState(false);
  useEffect(() => setIsMac(/mac|iphone|ipad/i.test(window.navigator.platform)), []);
  return <kbd className="ws-kbd">{isMac ? "⌘ K" : "Ctrl K"}</kbd>;
}

/** Looks like a field and opens the command menu, which has the real one. */
function SearchField({ onSearch }: WorkspaceControls) {
  return (
    <button type="button" onClick={onSearch} className="ws-switcher hidden lg:flex min-w-0 flex-1 max-w-[520px] items-center gap-3 pl-3.5 pr-2 h-10 text-left" style={{ ...TYPE.body, fontSize: "14px", color: COLORS.inkMuted, backgroundColor: COLORS.canvas, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
      <Icon name="search" size={16} />
      <span className="flex-1 truncate">Search properties, tools and reports</span>
      <SearchShortcut />
    </button>
  );
}

/** Starts the Quick guide, or starts it over. */
function GuideButton({ onGuide, guideButtonRef }: WorkspaceControls) {
  return (
    <button ref={guideButtonRef} type="button" onClick={onGuide} aria-label="Quick guide" className={`ws-secondary ${guideStyles.guideButton}`}>
      <GuideIcon />
      <span>Quick guide</span>
    </button>
  );
}

export default function WorkspaceTopBar({ workspace }: { workspace?: WorkspaceControls }) {
  return (
    <div className="ws-root ws-bar no-print w-full sticky top-0 z-[1100]">
      <header className="ws-bar-panel flex items-center justify-between gap-3 px-4 lg:pl-3 lg:pr-5">
        <Link href="/" aria-label="Evalative home" className={`inline-flex items-center ${workspace ? "lg:hidden" : "lg:pl-3"}`}>
          <BrandWordmark height={20} onDark alt="" />
        </Link>
        {workspace && <SidebarToggle {...workspace} />}
        {workspace && <SearchField {...workspace} />}
        {workspace?.onAddHome && <AddHomeButton onClick={workspace.onAddHome} isQuiet={workspace.hasHome} className="hidden lg:inline-flex" />}
        <div className="ml-auto flex items-center gap-1 min-[380px]:gap-2 sm:gap-5">
          {workspace && (
            <div className="flex items-center gap-1 min-[380px]:gap-2">
              <AskBarButton className={`ws-secondary ${guideStyles.guideButton}`} />
              <GuideButton {...workspace} />
            </div>
          )}
          <nav aria-label="Account" className="flex items-center gap-1 min-[380px]:gap-2 sm:gap-4">
            {/* On the smallest phones the bar is full: the assistant beside it leads to the plans too. */}
            <Link href="/pricing" className={`ws-link ${workspace ? "max-[349px]:!hidden" : ""}`} style={LINK_STYLE}>Plans</Link>
            <SignedOut>
              <SignInButton mode="modal">
                <button type="button" className="ws-link" style={{ ...TYPE.body, color: COLORS.ink }}>Sign in</button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <UpdatesBell onOpen={workspace?.onShowUpdates} />
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </nav>
        </div>
      </header>
    </div>
  );
}

/** Stands in while Clerk works out who is signed in; the workspace or the log-in screen brings its own bar after that. */
export function LoadingTopBar() {
  const { isLoaded } = useAuth();
  return isLoaded ? null : <WorkspaceTopBar />;
}
