"use client";

// components/marketing/site-header/MobileMenu.tsx
//
// The menu below 1280px, the same on every page: the links of the bar, then
// the sample dashboard, the way in and the button. The list of chapters is
// beside it, under the chapter's label (chapters/ChapterNav.tsx).

import type { RefObject } from "react";
import Link from "next/link";
import { SignedIn, UserButton } from "@clerk/nextjs";
import { BOOK_DEMO, SEE_SAMPLE } from "../../../lib/plan";
import DashboardLink from "../DashboardLink";
import type { ChapterId } from "../chapters/chapters";
import AccountLink from "./AccountLink";
import { NAV_ITEMS, currentPage, hrefOn, type Follow } from "./navItems";

interface MobileMenuProps {
  menuRef: RefObject<HTMLElement>;
  open: boolean;
  pathname: string | null;
  active: ChapterId | null;
  follow: Follow;
  /** A link was chosen: the menu closes and the focus moves on with the visitor. */
  onLeave: () => void;
}

export default function MobileMenu({ menuRef, open, pathname, active, follow, onLeave }: MobileMenuProps) {
  return (
    <nav
      id="mobile-menu"
      ref={menuRef}
      aria-label="Main"
      className="nav-stock menu-sheet"
      data-lenis-prevent=""
      data-leaving={open ? undefined : ""}
      // React 18 has no `inert` prop; as an attribute it passes through.
      {...(open ? null : ({ inert: "" } as object))}
    >
      <ul>
        {NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <Link
              href={hrefOn(item, pathname)}
              aria-current={currentPage(item, pathname) ?? (active !== null && item.chapter === active ? "location" : undefined)}
              onClick={(e) => {
                onLeave();
                follow(e, item.href);
              }}
              className="menu-row"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="menu-foot">
        <DashboardLink href={SEE_SAMPLE.href} onClick={onLeave} className="menu-button">
          {SEE_SAMPLE.label}
        </DashboardLink>
        <AccountLink className="menu-button" onPick={onLeave} />
        <Link href={BOOK_DEMO.href} onClick={onLeave} className="menu-button menu-button--filled">
          {BOOK_DEMO.label}
        </Link>
      </div>
      <SignedIn>
        <div className="menu-user">
          <UserButton afterSignOutUrl="/" />
          <span>Account</span>
        </div>
      </SignedIn>
    </nav>
  );
}
