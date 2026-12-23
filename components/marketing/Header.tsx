"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SAMPLE_DASHBOARD } from "./dashboard/links";
import { TOUR_HOME_COUNT } from "./tours/homes";
import { ClerkFailed, ClerkLoading, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import Logo from "./Logo";
import { CHAPTERS, CHAPTER_COUNT_LABEL, chapterIndex, chapterLabel, chapterNumber, getChapter, type ChapterHour, type ChapterId } from "./chapters/chapters";
import { PHOTOS, type PhotoKey } from "./chapters/photos";
import { followChapters, useActiveChapterId, useOverEnd } from "./chapters/useActiveChapter";
import DashboardLink from "./DashboardLink";
import { onScrollFrame, track } from "./light/clock";
import { calm } from "./light/hand";
import { chapterIdFromHref, isModifiedClick, scrollToChapter, useCinemaActive } from "./ProgressRail";
import { REPORT_PRICE } from "../../lib/offers";
import { FOUNDING_LIST_CTA, WAITLIST_OPEN } from "./roadmapData";
import "./nav.css";

/**
 * Homepage anchors are written as "/#..." so they work from every page.
 * /tours is a static HTML rewrite, so it needs a plain <a> (hard
 * navigation), never next/link.
 *
 * Five items (the owner's order, 23 Dec 2026): about us and the prices first,
 * then the product, in the order of the page. Those with a `menu` open a sheet;
 * without JS they are plain links to their chapter.
 */
type MenuId = "tours" | "how" | "pricing";
type NavItem = { href: string; label: string; menu?: MenuId };

/** Two of the plans lead to a sample dashboard. */
function PlanLink(props: ComponentProps<typeof DashboardLink>) {
  return props.href.startsWith("/demo-dashboard") ? <DashboardLink {...props} /> : <Link {...props} />;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/#pricing", label: "Pricing", menu: "pricing" },
  { href: "/#tours", label: "See it in 3D", menu: "tours" },
  { href: "/#how-it-works", label: "How it works", menu: "how" },
  { href: "/#faq", label: "FAQ" },
];

const CTA_HREF = "/#dashboard";
const CTA_LABEL = "See the dashboard";

/** Desktop header from 1280px (xl). Below it: logo, chapter label, menu button. */
const DESKTOP_QUERY = "(min-width: 1280px)";

type Follow = (e: MouseEvent<HTMLAnchorElement>, href: string) => void;

/** `late`: only shown when Clerk takes its time. Once it has failed, the link simply stays. */
const LogInLink = ({ late = false }: { late?: boolean }) => (
  <Link href="/sign-in" className={late ? "header-link header-link--late" : "header-link"}>
    Log in
  </Link>
);

/**
 * components/marketing/Header.tsx (shared by every page)
 *
 * The team's wordmark, the links and one button. `overlay` (homepage only):
 * on the cover the links stand on the morning sky without a bar, and the large
 * name of the cover takes the logo's place; it travels up here as one scrolls,
 * and the bar comes with it (nav.css, cover/useCoverMotion.ts): light with the
 * navy logo over the bright sky, dark glass over everything after it. The other pages
 * of the evening (page/EveningPage.tsx) pass their first hour as `evening`; on
 * the dashboards it also takes its own room (`inFlow`).
 *
 * "See the dashboard" is an outline until the cover's own button has left the
 * screen: never two filled buttons at once.
 *
 * The sheets (MainNav) are disclosures: a button and a plain list of links.
 *
 * Homepage chapter navigation (build-spec §4.3, §4.4, D13):
 * - The menu-button pattern runs below 1280px (xl), where the desktop
 *   ProgressRail is not shown. There the bar carries a centred chapter
 *   label ("04/07 See your dashboard", after the cover) that opens the menu
 *   on its "On this page" group, and a bar of 7 segments sits on its
 *   lower edge.
 * - The bar is a sibling layer of the <header>, not a child, so it stays
 *   pinned at the top when the header slides away.
 * - Inside the tours' film track (CinematicTour's `evalative:cinema` event)
 *   and on the last page the header hides on scroll down and shows on
 *   scroll up, at every width; never with the menu open or while focus is
 *   inside it. Under reduced motion it does so on the last page alone, and
 *   at once (nav.css).
 * - The nav item of the active chapter keeps a gold line (visual only;
 *   aria-current stays "page" for real pages).
 *
 * The auth cluster has a fixed width so Clerk's late client render can't
 * shift the nav (design brief §2.15). Clerk's SignUpButton lives in the
 * Pricing section's Free card only.
 */
export default function Header({ overlay = false, evening, inFlow = false }: { overlay?: boolean; evening?: ChapterHour; inFlow?: boolean }) {
  const home = overlay;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState<MenuId | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [goingDown, setGoingDown] = useState(false);
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const labelRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const focusChaptersRef = useRef(false);
  const menuRef = useRef<HTMLElement>(null);

  const activeId = useActiveChapterId();
  const overEnd = useOverEnd();
  const cinema = useCinemaActive();
  const active = home ? activeId : null;
  const hour = useHourUnderBar(home || Boolean(evening), evening ?? "dawn");
  const coverButtonGone = useCoverButtonGone(home);

  useEffect(() => {
    if (!overlay) return;
    let was: boolean | null = null;
    return onScrollFrame(({ y }) => {
      const next = y > 24;
      if (next !== was) return () => setScrolled((was = next));
    });
  }, [overlay]);

  // D13: hide on scroll down / show on scroll up, only inside the film track and on the last page.
  // The direction is known everywhere: one jump to the end (End key, scrollbar) is a single step.
  useEffect(() => {
    if (!home) return;
    let last = 0; // a page that opens further down (a reload at the end) counts as gone there
    return onScrollFrame(({ y }) => {
      if (Math.abs(y - last) < 6) return;
      const down = y > last;
      last = y;
      return () => setGoingDown(down);
    });
  }, [home]);

  /** Close the menu; return focus to whatever opened it unless the user is moving on (a link was chosen). */
  const closeMenu = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (!returnFocus) return;
    requestAnimationFrame(() => {
      const opener = openerRef.current ?? toggleRef.current;
      if (opener && document.activeElement !== opener) opener.focus();
    });
  }, []);

  const openMenu = useCallback((opener: HTMLButtonElement | null, focusChapters: boolean) => {
    openerRef.current = opener;
    focusChaptersRef.current = focusChapters;
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    // Move focus into the menu when it opens: from the chapter label, onto
    // the current chapter in "On this page" (else its first link).
    const menu = menuRef.current;
    const target = focusChaptersRef.current
      ? (menu?.querySelector<HTMLElement>('[data-menu-chapters] [aria-current="location"]') ?? menu?.querySelector<HTMLElement>("[data-menu-chapters] a"))
      : menu?.querySelector<HTMLElement>("a, button");
    target?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu(true);
    };
    // Like the desktop sheets: a press or the focus anywhere else closes it.
    const header = menu?.closest("[data-site-header]");
    const away = (e: Event) => {
      if (!header || !(e.target instanceof Element) || header.contains(e.target)) return;
      // Clerk's account window hangs on the body, but belongs to the avatar in this menu.
      if (e.target.closest("[data-floating-ui-portal]")) return;
      closeMenu(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open, closeMenu]);

  // Close the menu if the viewport grows to the desktop header.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [open]);

  /** On the homepage, links to a place on it scroll there smoothly and move focus to it. */
  const follow = useCallback<Follow>(
    (e, href) => {
      if (!home || isModifiedClick(e) || !href.includes("#")) return;
      if (scrollToChapter(href.slice(href.indexOf("#") + 1))) e.preventDefault();
    },
    [home],
  );

  const menuThere = useLinger(open, MENU_LEAVES);
  const onCover = overlay && !scrolled && !open;
  const paper = !(home || evening) || hour === "dawn";
  const hidden = home && goingDown && (cinema || overEnd) && !open && !sheet;
  const showChapterUi = home && active !== null && !overEnd;

  return (
    <>
      <header
        data-site-header=""
        data-hidden={hidden ? "" : undefined}
        data-overlay={overlay ? "" : undefined}
        data-top={onCover ? "" : undefined}
        data-open={open ? "" : undefined}
        data-tone={paper ? "paper" : "ink"}
        data-hour={home || evening ? hour : undefined}
        data-sheet={sheet ?? undefined}
        className={`site-header ${overlay || (evening && !inFlow) ? "fixed" : "sticky"} left-0 top-0 z-50 w-full ${paper ? "" : "mk-focus-dark"}`}
        onFocusCapture={() => setGoingDown(false)}
      >
        <div className="header-row">
          <span aria-hidden="true" className="header-pill" />

          <div className="header-lead">
            <Link href="/" aria-label="Evalative home" className="header-logo mk-press">
              {/* Phones: the mark alone while the chapter label shows, so the label fits on one line. */}
              <Logo onDark={!paper} compactBelow480={home && showChapterUi} />
            </Link>
            {home ? <RunningHead active={active} visible={showChapterUi} /> : null}
          </div>

          {home ? (
            <ChapterLabel
              buttonRef={labelRef}
              active={active}
              visible={showChapterUi}
              expanded={open}
              onOpen={() => (open ? closeMenu(true) : openMenu(labelRef.current, true))}
            />
          ) : null}

          <MainNav pathname={pathname} active={active} sheet={sheet} onSheet={setSheet} follow={follow} />

          <div className="header-account">
            {/* Fixed-width auth slot: the same width before and after Clerk loads. */}
            <div className="header-auth">
              {/* If Clerk is slow or never comes, there is still a way in (nav.css shows it after a moment).
                  Clerk may be there before React is: the first render is the server's, then Clerk is asked. */}
              {mounted ? (
                <>
                  <ClerkLoading>
                    <LogInLink late />
                  </ClerkLoading>
                  <ClerkFailed>
                    <LogInLink />
                  </ClerkFailed>
                  <SignedOut>
                    <SignInButton mode="modal">
                      <button type="button" className="header-link">
                        Log in
                      </button>
                    </SignInButton>
                  </SignedOut>
                  <SignedIn>
                    <DashboardLink href="/dashboard" className="header-link">
                      Dashboard
                    </DashboardLink>
                    <UserButton afterSignOutUrl="/" />
                  </SignedIn>
                </>
              ) : (
                <LogInLink late />
              )}
            </div>
            <Link href={CTA_HREF} className="header-cta mk-btn" data-filled={coverButtonGone ? "" : undefined} onClick={(e) => follow(e, CTA_HREF)}>
              <span>{CTA_LABEL}</span>
            </Link>
          </div>

          <button
            ref={toggleRef}
            type="button"
            className="header-menu mk-press"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => (open ? closeMenu(true) : openMenu(toggleRef.current, false))}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
          <noscript>
            <a href="#site-links" className="header-plain">
              Menu
            </a>
          </noscript>
        </div>

        {menuThere && (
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
            {home ? (
              <HomeMenu
                active={active}
                onChapter={(e, id) => {
                  if (!isModifiedClick(e)) closeMenu(false);
                  follow(e, `#${id}`);
                }}
                onLeave={() => closeMenu(false)}
              />
            ) : (
              <ul className="menu-list">
                {NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={item.href === pathname ? "page" : undefined} onClick={() => closeMenu(false)} className="menu-row">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="menu-foot">
              {home ? null : (
                <>
                  <ClerkLoading>
                    <Link href="/sign-in" className="menu-button">
                      Log in
                    </Link>
                  </ClerkLoading>
                  <ClerkFailed>
                    <Link href="/sign-in" className="menu-button">
                      Log in
                    </Link>
                  </ClerkFailed>
                  <SignedOut>
                    <SignInButton mode="modal">
                      <button type="button" onClick={() => closeMenu(false)} className="menu-button">
                        Log in
                      </button>
                    </SignInButton>
                  </SignedOut>
                  <SignedIn>
                    <DashboardLink href="/dashboard" onClick={() => closeMenu(false)} className="menu-button">
                      Dashboard
                    </DashboardLink>
                  </SignedIn>
                </>
              )}
              <Link
                href={CTA_HREF}
                onClick={(e) => {
                  closeMenu(false);
                  follow(e, CTA_HREF);
                }}
                className="menu-button menu-button--filled"
              >
                {CTA_LABEL}
              </Link>
            </div>
            {home ? null : (
              <SignedIn>
                <div className="menu-user">
                  <UserButton afterSignOutUrl="/" />
                  <span>Account</span>
                </div>
              </SignedIn>
            )}
          </nav>
        )}
      </header>

      {home ? <ChapterBar visible={active !== null || overEnd} headerHidden={hidden} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The evening under the bar                                           */
/* ------------------------------------------------------------------ */

/** The hour of what is passing under the bar: "dawn" (light) on the cover's sky, "late" (dark) over its foot and at night. */
function useHourUnderBar(on: boolean, first: ChapterHour): ChapterHour {
  const [hour, setHour] = useState(first);
  useEffect(() => {
    if (!on || !("IntersectionObserver" in window)) return;
    const places = Array.from(document.querySelectorAll<HTMLElement>(".evening [data-hour]"));
    const under = new Set<Element>();
    const read = (entries: IntersectionObserverEntry[]) => {
      entries.forEach((e) => (e.isIntersecting ? under.add(e.target) : under.delete(e.target)));
      const at = places.filter((el) => under.has(el)).pop();
      setHour(!at ? first : ((at.dataset.hour as ChapterHour | undefined) ?? "late"));
    };
    const strip = { rootMargin: "-5% 0px -94% 0px" }; // one thin strip at the height of the bar
    let watch: IntersectionObserver;
    try {
      watch = new IntersectionObserver(read, { ...strip, root: document }); // inside another page's frame the margin counts only with a root
    } catch {
      watch = new IntersectionObserver(read, strip); // Safari before 14 takes no document there
    }
    places.forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [on, first]);
  return hour;
}

/** Stays true a little longer than `on`: what leaves the screen has the time to do so. */
function useLinger(on: boolean, ms: number): boolean {
  const [there, setThere] = useState(on);
  useEffect(() => {
    if (on) return setThere(true);
    const timer = window.setTimeout(() => setThere(false), calm() ? 0 : ms);
    return () => window.clearTimeout(timer);
  }, [on, ms]);
  return on || there;
}

/** True once the cover's own button is off the screen (and everywhere there is none). */
function useCoverButtonGone(on: boolean): boolean {
  const [gone, setGone] = useState(!on);
  useEffect(() => {
    const button = on ? document.querySelector<HTMLElement>("#top .cover-button") : null;
    const cover = button?.closest<HTMLElement>(".cover");
    const act = button?.closest(".cover-act");
    const chapter = act?.nextElementSibling;
    if (!button || !cover || !act || !chapter) {
      setGone(true);
      return;
    }
    const [first, second] = [track(act), track(chapter)];
    let foot = 0; // of the button, in the cover
    let rest = 0; // how far the cover scrolls before it stays
    let was: boolean | null = null;
    const stop = onScrollFrame(({ y }, measured) => {
      if (measured) {
        foot = button.offsetHeight;
        for (let el: HTMLElement | null = button; el && el !== cover; el = el.offsetParent as HTMLElement | null) foot += el.offsetTop;
        const { position, top } = getComputedStyle(cover);
        rest = position === "sticky" ? Math.max(0, -parseFloat(top) || 0) : Infinity;
      }
      // The cover stays in its place while the first chapter slides over it: gone means covered, too.
      const at = first.box.top + foot - Math.min(y, rest);
      const next = at < 72 || second.box.top - y < at;
      if (next !== was) return () => setGone((was = next));
    });
    return () => {
      stop();
      first.release();
      second.release();
    };
  }, [on]);
  return gone;
}

/* ------------------------------------------------------------------ */
/* Main navigation with its three sheets                               */
/* ------------------------------------------------------------------ */

const MENU_LEAVES = 170; // ms, nav.css
const OPEN_AFTER = 200; // ms a mouse has to rest on an item
const SWITCH_AFTER = 70; // to a neighbour while a sheet is open: long enough to cross it on the way down
const CLOSE_AFTER = 220;
const WARM_FOR = 300; // just closed: the next one opens at once

/**
 * The next sheet starts at the size and place the last one has on the screen
 * this moment (it may still be on its way) and grows into its own (nav.css).
 */
function carry(from: MenuId, to: MenuId) {
  const last = document.getElementById(`nav-${from}`);
  const next = document.getElementById(`nav-${to}`);
  if (!last || !next) return;
  const plate = new DOMMatrixReadOnly(getComputedStyle(last, "::before").transform);
  next.style.setProperty("--from-x", `${last.offsetLeft + plate.e - next.offsetLeft}px`);
  next.style.setProperty("--from-w", String((last.offsetWidth * plate.a) / next.offsetWidth));
  next.style.setProperty("--from-h", String((last.offsetHeight * plate.d) / next.offsetHeight));
}

/**
 * Disclosure navigation (WAI-ARIA APG): each item with a sheet is a
 * button that shows a plain list of links. A mouse opens it by resting on it,
 * a click, tap, Enter or Space at once. A click on a sheet that hovering
 * opened keeps it open; the next click closes it. Escape closes and returns
 * focus; so does leaving it, scrolling on, or pressing elsewhere. Arrow keys
 * move along the bar and through the links, as an extra.
 */
function MainNav({
  pathname,
  active,
  sheet,
  onSheet,
  follow,
}: {
  pathname: string | null;
  active: ChapterId | null;
  sheet: MenuId | null;
  onSheet: (id: MenuId | null) => void;
  follow: Follow;
}) {
  const navRef = useRef<HTMLElement>(null);
  const glideRef = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const byHover = useRef(false);
  const closedAt = useRef(-1e6);
  const blocked = useRef<MenuId | null>(null);
  const byKey = useRef(false);
  // The sheets (and their pictures) are laid out once someone comes near.
  const [warm, setWarm] = useState(false);
  // Which side the next sheet's content comes from; null: the sheet itself comes down.
  const [side, setSide] = useState<"left" | "right" | null>(null);

  const order = (id: MenuId | null) => NAV_ITEMS.findIndex((n) => n.menu === id);
  const show = useCallback(
    (id: MenuId | null, hover = false) => {
      window.clearTimeout(timer.current);
      if (sheet && !id) closedAt.current = performance.now();
      byHover.current = hover;
      if (id !== sheet) setSide(sheet && id ? (order(id) > order(sheet) ? "right" : "left") : null);
      if (sheet && id && id !== sheet) carry(sheet, id);
      setWarm(true);
      onSheet(id);
    },
    [sheet, onSheet],
  );
  const later = (ms: number, id: MenuId | null) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => show(id, true), ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const button = (id: MenuId) => navRef.current?.querySelector<HTMLButtonElement>(`[aria-controls="nav-${id}"]`) ?? null;

  // While a sheet is open: Escape, a press elsewhere, or scrolling on closes it.
  useEffect(() => {
    if (!sheet) return;
    const from = window.scrollY;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const inside = navRef.current?.contains(document.activeElement);
      blocked.current = sheet;
      show(null);
      if (inside) button(sheet)?.focus();
    };
    const onPress = (e: globalThis.PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) show(null);
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - from) > 140) show(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("scroll", onScroll);
    };
  }, [sheet, show]);

  /** The light that rests on the item being pointed at and slides to the next. */
  const glide = (el: HTMLElement | null) => {
    const g = glideRef.current;
    if (!g) return;
    if (!el) {
      delete g.dataset.on;
      return;
    }
    const place = () => {
      g.style.setProperty("--l", `${el.offsetLeft}px`);
      g.style.setProperty("--r", `${el.offsetLeft + el.offsetWidth}px`);
    };
    if (g.dataset.on === undefined) {
      // It lights up where it is needed; it does not come from where it went out.
      g.style.transition = "none";
      place();
      void g.offsetWidth;
      g.style.transition = "";
    }
    place();
    g.dataset.on = "";
  };
  // It stays on the item whose sheet is open.
  const rest = () => glide(sheet ? button(sheet) : null);
  useEffect(() => {
    if (sheet) glide(button(sheet));
    else if (!navRef.current?.matches(":hover")) glide(null);
  }, [sheet]);

  const onEnter = (e: PointerEvent, id: MenuId) => {
    if (e.pointerType !== "mouse" || blocked.current === id) return;
    if (sheet === id) window.clearTimeout(timer.current);
    else if (sheet) later(SWITCH_AFTER, id);
    else later(performance.now() - closedAt.current < WARM_FOR ? 0 : OPEN_AFTER, id);
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    blocked.current = null;
    window.clearTimeout(timer.current);
    if (sheet && byHover.current) later(CLOSE_AFTER, null);
  };
  const onToggle = (id: MenuId) => {
    if (sheet !== id) show(id);
    else if (byHover.current) byHover.current = false;
    else {
      blocked.current = id;
      show(null);
    }
  };

  const onBlur = (e: FocusEvent) => {
    const to = e.relatedTarget as HTMLElement | null;
    // Pressing a neighbour moves the focus first: its click then changes the sheet.
    if (!byKey.current && to?.dataset.menu) return;
    if (sheet && to && !button(sheet)?.closest("li")?.contains(to)) show(null);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    byKey.current = true;
    if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const nav = navRef.current;
    const at = document.activeElement as HTMLElement | null;
    if (!nav || !at) return;
    const panel = at.closest<HTMLElement>(".nav-sheet");
    const focus = (list: HTMLElement[], i: number) => list[Math.max(0, Math.min(list.length - 1, i))]?.focus();
    if (panel) {
      const links = Array.from(panel.querySelectorAll<HTMLElement>("a"));
      const i = links.indexOf(at);
      e.preventDefault();
      if (e.key === "Home") focus(links, 0);
      else if (e.key === "End") focus(links, links.length - 1);
      else if (e.key === "ArrowUp" && i === 0 && sheet) button(sheet)?.focus();
      else focus(links, i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1));
      return;
    }
    const id = at.dataset.menu as MenuId | undefined;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!id || e.key === "ArrowUp") return;
      e.preventDefault();
      if (sheet !== id) show(id);
      // The sheet is there from its first frame on.
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`#nav-${id} a`)?.focus()));
      return;
    }
    const tops = Array.from(nav.querySelectorAll<HTMLElement>(".nav-top")).filter((el) => el.offsetWidth > 0);
    const i = tops.indexOf(at);
    e.preventDefault();
    focus(tops, e.key === "Home" ? 0 : e.key === "End" ? tops.length - 1 : i + (e.key === "ArrowRight" ? 1 : -1));
  };

  const pick: Follow = (e, href) => {
    if (!isModifiedClick(e)) show(null);
    follow(e, href);
  };

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className="header-nav"
      data-warm={warm ? "" : undefined}
      data-side={side ?? undefined}
      onPointerEnter={() => setWarm(true)}
      onPointerDown={() => {
        byKey.current = false;
        setWarm(true);
      }}
      onPointerLeave={rest}
      onFocus={() => setWarm(true)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <span ref={glideRef} aria-hidden="true" className="nav-glide" />
      <ul>
        {NAV_ITEMS.map((item) => {
          const chapter = chapterIdFromHref(item.href);
          const held = chapter !== null && chapter === active;
          // Pricing and FAQ are a chapter and a page of their own: the item is marked on both.
          const current = pathname === item.href || pathname === item.href.replace("/#", "/");
          const { menu } = item;
          if (!menu)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="nav-top"
                  aria-current={pathname === item.href ? "page" : undefined}
                  data-held={held || current ? "" : undefined}
                  onPointerEnter={(e) => e.pointerType === "mouse" && glide(e.currentTarget)}
                  onClick={(e) => pick(e, item.href)}
                >
                  {item.label}
                </Link>
              </li>
            );
          const isOpen = sheet === menu;
          return (
            <li key={item.href} onPointerEnter={(e) => onEnter(e, menu)} onPointerLeave={onLeave}>
              {/* Without JS: the way to the chapter itself. */}
              <a href={item.href} className="nav-top nav-top--plain">
                {item.label}
              </a>
              <button
                type="button"
                className="nav-top nav-top--button"
                data-menu={menu}
                data-held={held || current ? "" : undefined}
                aria-expanded={isOpen}
                aria-controls={`nav-${menu}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && glide(e.currentTarget)}
                onClick={() => onToggle(menu)}
              >
                {item.label}
                <span aria-hidden="true" className="nav-chevron" />
              </button>
              <div id={`nav-${menu}`} className="nav-stock nav-sheet" data-open={isOpen ? "" : undefined}>
                <div className="nav-sheet__in">{SHEETS[menu](pick)}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* What is on the sheets                                               */
/* ------------------------------------------------------------------ */

/** The homes of the /tours demo that have a picture (public/tours-preview), without the demo's own panels on it. */
const HOMES = [
  { id: "3f89bbd3", name: "NJ Ranch Home", by: "luxury_scans", src: "/tours-preview/ranch.jpg", at: "79% 79%", zoom: 1.67 },
  { id: "e47d3c98", name: "Mediterranean Villa", by: "havuzsalim", src: "/tours-preview/villa-pool.jpg", at: "72% 53%", zoom: 2.2 },
  { id: "ef1dc612", name: "The Grange Library", by: "artfletch", src: "/tours-preview/library.jpg", at: "80% 75%", zoom: 1.66 },
];

/** A line for each of the four parts: the shortest version of the chapter's own promise. */
const PARTS: { id: ChapterId; line: string; photo: PhotoKey }[] = [
  { id: "decisions", line: "Pick a question and see the answer.", photo: "kitchen" },
  { id: "dashboard", line: "Your answer, your monthly costs and a report to print.", photo: "living" },
  { id: "how-it-works", line: "You give the numbers, we do the math.", photo: "city" },
  { id: "independence", line: "No commissions and no referral fees.", photo: "dusk" },
];

const PLANS: { name: string; price: string; per?: string; note: string; href: string }[] = [
  { name: "Free", price: "$0", note: "Free to use", href: "/#demo" },
  { name: "Pro", price: "$9.99", per: "/mo", note: "Free to try. Open the sample dashboard", href: SAMPLE_DASHBOARD.pro },
  { name: "Max", price: "$19.99", per: "/mo", note: "Free to try. Open the sample dashboard", href: SAMPLE_DASHBOARD.max },
];

const SHEETS: Record<MenuId, (pick: Follow) => ReactNode> = {
  tours: (pick) => (
    <>
      <div className="nav-tours">
        <Link href="/#tours" onClick={(e) => pick(e, "/#tours")} className="nav-film">
          <span className="nav-photo">
            <Image src="/media/tour/stills/tour-still-living-v1.jpg" alt="" width={1600} height={900} sizes="340px" quality={60} />
          </span>
          <span className="nav-title">See how it adds up</span>
          <span className="nav-line">Walk through a computer-generated home and watch the total add up.</span>
        </Link>
        <div>
          <p className="nav-label" id="nav-homes">
            Walk through one yourself
          </p>
          <ul aria-labelledby="nav-homes">
            {HOMES.map((h) => (
              <li key={h.id}>
                {/* Plain <a>: /tours is a rewrite to a static page. */}
                <a href={`/tours?home=${h.id}`} className="nav-home">
                  <span className="nav-photo">
                    <Image src={h.src} alt="" width={640} height={360} sizes="260px" quality={60} style={{ transformOrigin: h.at, "--zoom": h.zoom } as CSSProperties} />
                  </span>
                  <span>
                    <span className="nav-name">{h.name}</span>
                    <span className="nav-line">3D scene by {h.by}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <SheetFoot note="Demo prices. Large downloads, so Wi-Fi is best. 3D scenes licensed CC BY 4.0.">
        <a href="/tours" className="nav-more">
          See all {TOUR_HOME_COUNT} demo homes
        </a>
      </SheetFoot>
    </>
  ),
  how: (pick) => (
    <>
      <div className="nav-how">
        <span aria-hidden="true" className="nav-photo">
          {PARTS.map((p) => (
            <Image key={p.id} src={PHOTOS[p.photo].src} alt="" width={PHOTOS[p.photo].width} height={PHOTOS[p.photo].height} sizes="460px" quality={60} />
          ))}
        </span>
        <ul>
          {PARTS.map((p, i) => (
            <li key={p.id}>
              <Link href={`/#${p.id}`} onClick={(e) => pick(e, `/#${p.id}`)} className="nav-part" data-part={i + 1}>
                <span className="nav-title">{getChapter(p.id).name}</span>
                <span className="nav-line">{p.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <SheetFoot note="Free to try. No account needed.">
        <Link href="/#works-today" onClick={(e) => pick(e, "/#works-today")} className="nav-more">
          What you can do today
        </Link>
      </SheetFoot>
    </>
  ),
  pricing: (pick) => (
    <>
      <ul className="nav-plans">
        {PLANS.map((p) => (
          <li key={p.name}>
            <PlanLink href={p.href} onClick={(e) => pick(e, p.href)} className="nav-plan">
              <span className="nav-name">{p.name}</span>
              <span className="nav-price">
                {p.price}
                {p.per ? <small>{p.per}</small> : null}
              </span>
              <span className="nav-line">{p.note}</span>
            </PlanLink>
          </li>
        ))}
      </ul>
      <SheetFoot note="Nothing is charged today.">
        <Link href="/#pricing" onClick={(e) => pick(e, "/#pricing")} className="nav-more">
          Plans and pricing
        </Link>
        <Link href="/pricing" onClick={(e) => pick(e, "/pricing")} className="nav-more">
          Compare every feature
        </Link>
        <Link href="/property-report" onClick={(e) => pick(e, "/property-report")} className="nav-more">
          One-time report, {REPORT_PRICE}
        </Link>
        <Link href="/contact-sales" onClick={(e) => pick(e, "/contact-sales")} className="nav-more">
          For professionals
        </Link>
        {WAITLIST_OPEN ? (
          <Link href="/#founding-list" onClick={(e) => pick(e, "/#founding-list")} className="nav-more">
            {FOUNDING_LIST_CTA}
          </Link>
        ) : null}
      </SheetFoot>
    </>
  ),
};

function SheetFoot({ note, children }: { note: string; children: ReactNode }) {
  return (
    <div className="nav-foot">
      {children}
      <p>{note}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Homepage pieces                                                     */
/* ------------------------------------------------------------------ */

/** The chapter's name beside the logo, as at the head of a book's page. The rail and the headings say it to screen readers. */
function RunningHead({ active, visible }: { active: ChapterId | null; visible: boolean }) {
  const id = useLastChapter(active);
  return (
    <span aria-hidden="true" className="header-running" data-on={visible ? "" : undefined}>
      {id ? <span key={id}>{getChapter(id).name}</span> : null}
    </span>
  );
}

/** The active chapter, or the last one while its label fades out. */
function useLastChapter(active: ChapterId | null): ChapterId | null {
  const [shownId, setShownId] = useState<ChapterId | null>(active);
  useEffect(() => {
    if (active) setShownId(active);
  }, [active]);
  return active ?? shownId;
}

/**
 * "04/07 See your dashboard", centred between the logo and the menu button
 * below 1280px. Fades in over 200ms after the cover; keeps the last label
 * while fading out. Opens the menu on "On this page".
 */
function ChapterLabel({
  buttonRef,
  active,
  visible,
  expanded,
  onOpen,
}: {
  buttonRef: RefObject<HTMLButtonElement>;
  active: ChapterId | null;
  visible: boolean;
  expanded: boolean;
  onOpen: () => void;
}) {
  const id = useLastChapter(active);
  return (
    <div className="header-label">
      {id ? (
        <button
          ref={buttonRef}
          type="button"
          data-chapter-label=""
          data-on={visible ? "" : undefined}
          aria-expanded={expanded}
          aria-controls="mobile-menu"
          aria-label={`${chapterLabel(id)}, open the chapter list`}
          onClick={onOpen}
          className="mk-press"
        >
          <span className="header-label__count">
            {chapterNumber(id)}
            <span>/{CHAPTER_COUNT_LABEL}</span>
          </span>
          {/* textContent reads "04/07 · See your dashboard"; the gap does the visual spacing. */}
          <span className="sr-only">{" · "}</span>
          {/* One line: below 480px the logo drops its wordmark to make room (ellipsis only as a last resort). */}
          <span className="header-label__name">{getChapter(id).name}</span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * The progress bar on the pill's lower edge (7 segments; aria-hidden). Done
 * segments are brass, the active one fills with scaleX(progress). Its own
 * fixed layer, moved to the top of the screen while the header is hidden.
 * Below 1280px only.
 */
function ChapterBar({ visible, headerHidden }: { visible: boolean; headerHidden: boolean }) {
  const lines = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => followChapters(lines.current, window.matchMedia("(max-width: 1279.98px)")), []);
  return (
    <div aria-hidden="true" data-chapter-bar="" data-on={visible ? "" : undefined} data-up={headerHidden ? "" : undefined} className="chapter-bar">
      {CHAPTERS.map((ch, i) => (
        <span key={ch.id} data-bar-segment="">
          <span ref={(el) => void (lines.current[i] = el)} />
        </span>
      ))}
    </div>
  );
}

/** Mobile menu on the homepage: "On this page" (01–07) and "More", then the CTA. */
function HomeMenu({
  active,
  onChapter,
  onLeave,
}: {
  active: ChapterId | null;
  onChapter: (e: MouseEvent<HTMLAnchorElement>, id: ChapterId) => void;
  onLeave: () => void;
}) {
  return (
    <>
      <div role="group" aria-labelledby="menu-on-this-page" data-menu-chapters="">
        <p id="menu-on-this-page" className="nav-label">
          On this page
        </p>
        <ol className="menu-list">
          {CHAPTERS.map((ch, i) => {
            const current = ch.id === active;
            return (
              <li key={ch.id} style={{ "--i": i } as CSSProperties}>
                <a href={`#${ch.id}`} aria-current={current ? "location" : undefined} onClick={(e) => onChapter(e, ch.id)} className="menu-row">
                  <span className="menu-row__number">{i + 1}</span>
                  <span className="sr-only">{"\u00A0"}</span>
                  <span className="min-w-0">{ch.name}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>

      <hr className="nav-groove" />
      <div role="group" aria-labelledby="menu-more">
        <p id="menu-more" className="nav-label">
          More
        </p>
        <ul className="menu-more">
          <li>
            <Link href="/about" onClick={onLeave}>
              About
            </Link>
          </li>
          <li>
            <Link href="/pricing" onClick={onLeave}>
              Pricing
            </Link>
          </li>
          <li>
            <Link href="/contact-sales" onClick={onLeave}>
              For professionals
            </Link>
          </li>
          <li>
            <ClerkLoading>
              <Link href="/sign-in" onClick={onLeave}>
                Log in
              </Link>
            </ClerkLoading>
            <ClerkFailed>
              <Link href="/sign-in" onClick={onLeave}>
                Log in
              </Link>
            </ClerkFailed>
            <SignedOut>
              <SignInButton mode="modal">
                <button type="button" onClick={onLeave}>
                  Log in
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <DashboardLink href="/dashboard" onClick={onLeave}>
                Dashboard
              </DashboardLink>
            </SignedIn>
          </li>
          <li>
            <a href="/tours" onClick={onLeave}>
              3D homes
            </a>
          </li>
          <SignedIn>
            <li className="menu-user">
              <UserButton afterSignOutUrl="/" />
              <span>Account</span>
            </li>
          </SignedIn>
        </ul>
      </div>
    </>
  );
}
