"use client";

/**
 * components/dashboard/WorkspaceTopBar.tsx
 *
 * The bar at the top of the workspace. Inside the workspace it also holds
 * the sidebar control and the search field, and
 * leaves the logo to the sidebar on wide screens; on its own (while the account loads, or on the
 * log-in screen) it shows the logo. The account controls are
 * Clerk's own, and nothing here changes how signing in works.
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { dropSomebodyElsesPush } from "../../lib/browserPush";
import { BOOK_DEMO } from "../../lib/plan";
import BrandWordmark from "../BrandWordmark";
import { Icon } from "./workspace/icons";
import { COLORS, TYPE } from "./theme";
import { useNotificationsSource, type NotificationsSource } from "./usePropertyData";

const NotificationsDialog = dynamic(() => import("./NotificationsDialog"), { ssr: false });

const LOG_IN_STYLE: CSSProperties = { ...TYPE.body, color: COLORS.inkMuted };
const DEMO_STYLE: CSSProperties = { ...TYPE.body, color: COLORS.ink, fontWeight: 600 };

/** How a link from outside the dashboard, and a browser notification (public/notify-sw.js), ask for the list. */
const LIST_HASH = "#notifications";
const OPEN_LIST = "evalative:open-notifications";

/** Opens the list on arrival at its address, and when a browser notification is pressed while the page is open. */
function useAskedFromOutside(open: () => void) {
  useEffect(() => {
    const openFromAddress = () => {
      if (window.location.hash !== LIST_HASH) return;
      // Taken out of the address, or closing the list and loading the page again would bring it back.
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
      open();
    };
    const openFromBrowser = (event: MessageEvent) => { if (event.data === OPEN_LIST) open(); };
    openFromAddress();
    window.addEventListener("hashchange", openFromAddress);
    navigator.serviceWorker?.addEventListener("message", openFromBrowser);
    return () => {
      window.removeEventListener("hashchange", openFromAddress);
      navigator.serviceWorker?.removeEventListener("message", openFromBrowser);
    };
  }, [open]);
}

/** The bell and the list it opens. */
function Notifications() {
  const updates = useNotificationsSource({ limit: 20 });
  const { refresh } = updates;
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => {
    setIsOpen(true);
    void refresh();
  }, [refresh]);
  useAskedFromOutside(open);
  const { userId } = useAuth();
  useEffect(() => {
    // Tried again the next time the dashboard opens.
    if (userId) dropSomebodyElsesPush(userId).catch(() => undefined);
  }, [userId]);
  return (
    <>
      <Bell updates={updates} onOpen={open} />
      {isOpen && <NotificationsDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}

/** A bell with the unread count. Without the server's notifications it still opens the list, which says so and keeps what this browser knows. */
function Bell({ updates, onOpen }: { updates: NotificationsSource; onOpen: () => void }) {
  const unread = updates.data?.unread_count ?? 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={updates.source !== "live" ? "Notifications" : unread > 0 ? `Notifications, ${unread} new` : "Notifications, none new"}
      className="ws-icon-button relative"
      style={{ width: 44, height: 44, color: unread > 0 ? COLORS.ink : undefined }}
    >
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5" />
        <path d="M10 19.5a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 min-w-[16px] h-4 px-1 inline-flex items-center justify-center text-[14px] font-semibold tabular-nums"
          style={{ backgroundColor: COLORS.accent, color: COLORS.canvas, borderRadius: 8 }}
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

interface WorkspaceControls {
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onSearch: () => void;
}

function SidebarToggle({ isSidebarCollapsed, onToggleSidebar }: WorkspaceControls) {
  const label = isSidebarCollapsed ? "Expand the sidebar" : "Collapse the sidebar";
  return (
    <button type="button" onClick={onToggleSidebar} aria-label={label} title={label} className="ws-icon-button ws-sidebar-toggle" style={{ width: 44, height: 44 }}>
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
    <button type="button" onClick={onSearch} className="ws-switcher hidden lg:flex min-w-0 flex-1 max-w-[520px] items-center gap-3 pl-3.5 pr-2 h-11 text-left" style={{ ...TYPE.body, fontSize: "14px", color: COLORS.inkMuted, backgroundColor: COLORS.canvas, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
      <Icon name="search" size={16} />
      <span className="flex-1 truncate">Search clients, listings, valuations and tools</span>
      <SearchShortcut />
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
        <div className="ml-auto flex items-center gap-1 min-[380px]:gap-2 sm:gap-5">
          <nav aria-label="Account" className="flex items-center gap-1 min-[380px]:gap-2 sm:gap-4">
            <SignedOut>
              <Link href={BOOK_DEMO.href} className="ws-secondary inline-flex h-11 shrink-0 items-center px-3 sm:px-4 whitespace-nowrap" style={DEMO_STYLE}>{BOOK_DEMO.label}</Link>
              <SignInButton mode="modal">
                <button type="button" className="ws-link min-h-[44px] whitespace-nowrap" style={LOG_IN_STYLE}>Log in</button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              {workspace && <Notifications />}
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
