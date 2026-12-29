// components/marketing/site-header/navItems.ts
//
// The six links of the header and of its menu below 1280px. Homepage anchors
// are written as "/#..." so they work from every page.

import type { MouseEvent } from "react";
import type { ChapterId } from "../chapters/chapters";

export interface NavItem {
  href: string;
  label: string;
  /** The homepage chapter that marks this item while it is being read. */
  chapter?: ChapterId;
  /** The page that marks it, where it has one of its own. */
  page?: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/#our-purpose", label: "Our purpose", chapter: "our-purpose" },
  { href: "/#dashboard", label: "Dashboard", chapter: "dashboard" },
  { href: "/#flight", label: "3D flight", chapter: "flight" },
  { href: "/#pricing", label: "Pricing", chapter: "pricing", page: "/pricing" },
  { href: "/faq", label: "Questions", chapter: "faq", page: "/faq" },
  { href: "/about", label: "About", page: "/about" },
];

/** The steps from client to listing, on /about. */
export const HOW_IT_WORKS = { href: "/about#how-it-works", label: "See how it works" } as const;

/** What a press on a link does before the browser follows it. */
export type Follow = (e: MouseEvent<HTMLAnchorElement>, href: string) => void;

/** The item of the open page, or of the chapter being read. */
export const isHere = (item: NavItem, pathname: string | null, active: ChapterId | null): boolean =>
  (item.page !== undefined && item.page === pathname) || (item.chapter !== undefined && item.chapter === active);

const isOpenPage = (item: NavItem, pathname: string | null): boolean => item.page !== undefined && item.page === pathname;

/** Where the link leads. On the item's own page it stays there: "Pricing" does not leave /pricing for the homepage. */
export const hrefOn = (item: NavItem, pathname: string | null): string => (item.page !== undefined && isOpenPage(item, pathname) ? item.page : item.href);

/** aria-current: only a link to the open page itself is "page". */
export const currentPage = (item: NavItem, pathname: string | null): "page" | undefined => (isOpenPage(item, pathname) ? "page" : undefined);
