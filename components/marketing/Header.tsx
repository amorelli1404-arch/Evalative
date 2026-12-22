"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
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
import { ClerkFailed, ClerkLoading, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import Logo from "./Logo";
import { CHAPTERS, CHAPTER_COUNT_LABEL, chapterIndex, chapterLabel, chapterNumber, getChapter, type ChapterHour, type ChapterId } from "./chapters/chapters";
import { useActiveChapter, useActiveChapterId, useOverFooter } from "./chapters/useActiveChapter";
import { chapterIdFromHref, isModifiedClick, scrollToChapter, useCinemaActive } from "./ProgressRail";
import { FOUNDING_LIST_CTA } from "./roadmapData";
import "./nav.css";

/**
 * Homepage anchors are written as "/#..." so they work from every page.
 * /tours is a static HTML rewrite, so it needs a plain <a> (hard
 * navigation), never next/link.
 *
 * Five items in page order (build-spec §4.4). "Drone tours" is chapter 01,
 * right after the cover (owner's final decision). The first three open a
 * sheet; without JS they are plain links to their chapter.
 */
type MenuId = "tours" | "how" | "pricing";
type NavItem = { href: string; label: string; menu?: MenuId };

const NAV_ITEMS: NavItem[] = [
  { href: "/#tours", label: "Drone tours", menu: "tours" },
  { href: "/#how-it-works", label: "How it works", menu: "how" },
  { href: "/#pricing", label: "Pricing", menu: "pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/about", label: "About" },
];

const CTA_HREF = "/#demo";
const CTA_LABEL = "Try the sample";

/** Desktop header from 1280px (xl). Below it: logo, chapter label, menu button. */
const DESKTOP_QUERY = "(min-width: 1280px)";
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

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
 * One object from the cover to the footer: a long pill of smoked glass in a
 * brass rim (nav.css). `overlay` (homepage only): on the cover it holds the
 * name, the links and "Log in". After 24px of scroll the same pill grows to
 * the page's width and gains the tower, the running chapter name and "Try the
 * sample". Its colour is the hour of the chapter that passes under it, and
 * from first light (07, the footer) it is paper. The other pages of the
 * evening (page/EveningPage.tsx) pass their first hour as `evening`; on the
 * dashboards it also takes its own room (`inFlow`). Its parts only move by
 * transform.
 *
 * "Try the sample" is an outline until the cover's own button has left the
 * screen: never two filled buttons at once.
 *
 * The sheets (MainNav) are disclosures: a button and a plain list of links.
 *
 * Homepage chapter navigation (build-spec §4.3, §4.4, D13):
 * - The menu-button pattern runs below 1280px (xl), where the desktop
 *   ProgressRail is not shown. There the pill carries a centred chapter
 *   label ("03/07 Get your verdict", after the cover) that opens the menu
 *   on its "On this page" group, and a bar of 7 segments sits on its
 *   lower edge.
 * - The bar is a sibling layer of the <header>, not a child, so it stays
 *   pinned at the top when the header slides away.
 * - Inside the 01 film track (CinematicTour's `evalative:cinema` event)
 *   the header hides on scroll down and shows on scroll up, at every
 *   width; never under reduced motion, with the menu open, or while focus
 *   is inside it.
 * - The nav item of the active chapter keeps its brass mark (visual only;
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
  const [hiddenByScroll, setHiddenByScroll] = useState(false);
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const labelRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const focusChaptersRef = useRef(false);
  const menuRef = useRef<HTMLElement>(null);

  const activeId = useActiveChapterId();
  const overFooter = useOverFooter();
  const cinema = useCinemaActive();
  const active = home ? activeId : null;
  const hour = useHourUnderBar(home || Boolean(evening), evening ?? "sunset");
  const coverButtonGone = useCoverButtonGone(home);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  // D13: hide on scroll down / show on scroll up, only inside the film track.
  useEffect(() => {
    if (!home || !cinema || open) {
      setHiddenByScroll(false);
      return;
    }
    const reduce = window.matchMedia(REDUCE_QUERY);
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - last;
      if (Math.abs(delta) < 6) return;
      last = y;
      setHiddenByScroll(!reduce.matches && delta > 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [home, cinema, open]);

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

  const pill = overlay && !scrolled && !open;
  const paper = !(home || evening) || hour === "dawn";
  const hidden = hiddenByScroll && !open && !sheet;
  const showChapterUi = home && active !== null && !overFooter;

  return (
    <>
      <header
        data-site-header=""
        data-hidden={hidden ? "" : undefined}
        data-pill={pill ? "" : undefined}
        data-tone={paper ? "paper" : "ink"}
        data-hour={home || evening ? hour : undefined}
        data-sheet={sheet ?? undefined}
        className={`site-header ${overlay || (evening && !inFlow) ? "fixed" : "sticky"} left-0 top-0 z-50 w-full ${paper ? "" : "mk-focus-dark"}`}
        onFocusCapture={() => setHiddenByScroll(false)}
      >
        <div className="header-row">
          <span aria-hidden="true" className="header-pill" data-lit="">
            <span className="header-pill__half" />
            <span className="header-pill__half" />
          </span>

          <div className="header-lead">
            <Link href="/" aria-label="Evalative home" className="header-logo mk-press">
              {/* Phones: the mark alone while the chapter label shows, so the label fits on one line. */}
              <Logo onDark={!paper} compactBelow480={home && showChapterUi} />
            </Link>
            {home ? <RunningHead active={active} visible={showChapterUi && !pill} /> : null}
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
                    <Link href="/dashboard" className="header-link">
                      Dashboard
                    </Link>
                    <UserButton afterSignOutUrl="/" />
                  </SignedIn>
                </>
              ) : (
                <LogInLink late />
              )}
            </div>
            <Link href={CTA_HREF} className="header-cta mk-btn" data-filled={coverButtonGone ? "" : undefined} onClick={(e) => follow(e, CTA_HREF)}>
              {CTA_LABEL}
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
            <span aria-hidden="true" />
          </button>
        </div>

        {open && (
          <nav id="mobile-menu" ref={menuRef} aria-label="Main" className="nav-stock menu-sheet" data-lenis-prevent="">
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
                    <Link href="/dashboard" onClick={() => closeMenu(false)} className="menu-button">
                      Dashboard
                    </Link>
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

      {home ? <ChapterBar visible={active !== null || overFooter} complete={overFooter} headerHidden={hidden} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The evening under the bar                                           */
/* ------------------------------------------------------------------ */

/** The hour of the chapter that is passing under the bar; "sunset" on the cover, "dawn" over the footer. */
function useHourUnderBar(on: boolean, first: ChapterHour | "sunset"): ChapterHour | "sunset" {
  const [hour, setHour] = useState(first);
  useEffect(() => {
    if (!on || !("IntersectionObserver" in window)) return;
    const places = Array.from(document.querySelectorAll<HTMLElement>(".chapter[data-hour], [data-site-footer]"));
    const under = new Set<Element>();
    // One thin strip at the height of the bar.
    const watch = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? under.add(e.target) : under.delete(e.target)));
        const at = places.filter((el) => under.has(el)).pop();
        setHour(!at ? first : ((at.dataset.hour as ChapterHour | undefined) ?? "dawn"));
      },
      { rootMargin: "-5% 0px -94% 0px" },
    );
    places.forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [on, first]);
  return hour;
}

/** True once the cover's own button is off the screen (and everywhere there is none). */
function useCoverButtonGone(on: boolean): boolean {
  const [gone, setGone] = useState(!on);
  useEffect(() => {
    const button = on ? document.querySelector("#top .cover-button") : null;
    if (!button || !("IntersectionObserver" in window)) {
      setGone(true);
      return;
    }
    const watch = new IntersectionObserver((entries) => setGone(!entries[entries.length - 1].isIntersecting));
    watch.observe(button);
    return () => watch.disconnect();
  }, [on]);
  return gone;
}

/* ------------------------------------------------------------------ */
/* Main navigation with its three sheets                               */
/* ------------------------------------------------------------------ */

const OPEN_AFTER = 200; // ms a mouse has to rest on an item
const SWITCH_AFTER = 70; // to a neighbour while a sheet is open: long enough to cross it on the way down
const CLOSE_AFTER = 220;
const WARM_FOR = 300; // just closed: the next one opens at once

/**
 * Disclosure navigation (WAI-ARIA APG): each of the first three items is a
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
    const to = e.relatedTarget as Node | null;
    if (sheet && to && !button(sheet)?.closest("li")?.contains(to)) show(null);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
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
      onPointerDown={() => setWarm(true)}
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
              <div id={`nav-${menu}`} className="nav-stock nav-sheet" data-lit="" data-open={isOpen ? "" : undefined}>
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

/**
 * House fronts in cubes, one character to a cube, in the colours the storm
 * builds with. The windows are numbered: on the "How it works" sheet the one
 * belonging to a link lights up with it; on "Pricing" only the house that
 * works today has its lights on.
 */
const PAINT: Record<string, string> = {
  r: "#b9522b", // roof
  e: "#8d3a20", // eaves
  k: "#8a5a45", // chimney
  w: "#f0dfc0", // wall
  t: "#fffaf0", // trim
  d: "#6b2a16", // door
  g: "#7d8444", // hedge
  s: "#cdb98f", // step
};
const DARK = "#4b3a46";

const HOUSES = {
  four: [
    "..........rr..........",
    "....kk...rrrr.........",
    "....kk..rrrrrr........",
    "....kk.rrrrrrrr.......",
    "....kkrrrrrrrrrr......",
    "....krrrrrrrrrrrr.....",
    "....rrrrrrrrrrrrrr....",
    "...eeeeeeeeeeeeeeee...",
    "....wwwwwwwwwwwwww....",
    "....w1111wwww2222w....",
    "....w1111wwww2222w....",
    "....w1111wwww2222w....",
    "....wwwwwwwwwwwwww....",
    "...tttttttttttttttt...",
    "....w3333wddw4444w....",
    "....w3333wddw4444w....",
    ".gg.w3333wddw4444w.gg.",
    "ggggwwwwwwddwwwwwwgggg",
    "ggggggggssssssgggggggg",
  ],
  free: ["....rr....", "...rrrr...", "..rrrrrr..", ".eeeeeeee.", "..wwwwww..", "..w11ddw..", "..w11ddw..", "g.wwwddw.g", "ggggssgggg"],
  pro: [
    "......rr......",
    ".kk..rrrr.....",
    ".kk.rrrrrr....",
    ".kkrrrrrrrr...",
    ".krrrrrrrrrr..",
    ".eeeeeeeeeeee.",
    "..w11wwww22w..",
    "..w11wwww22w..",
    "..wwwwwwwwww..",
    "..w33wddw44w..",
    "..w33wddw44w..",
    "g.wwwwddwwww.g",
    "gggggssssggggg",
  ],
  max: [
    ".......rr.........",
    "..kk..rrrr........",
    "..kk.rrrrrr..rr...",
    "..kkrrrrrrrrrrrr..",
    "..krrrrrrrrrrrrrr.",
    ".eeeeeeeeeeeeeeee.",
    "..w11ww22ww33www..",
    "..w11ww22ww33www..",
    "..wwwwwwwwwwwwww..",
    ".tttttttttttttttt.",
    "..w11ww22ww33www..",
    "..w11ww22ww33www..",
    "..wwwwwwwwwwwwww..",
    "..w44wwddwwtttttt.",
    "..w44wwddwwtddddt.",
    "g.wwwwwddwwtddddt.",
    "gggggggsssssssssgg",
  ],
} as const;
type HouseFront = keyof typeof HOUSES;

/** One path per colour, and one of the whole outline. */
function pathsOf(rows: readonly string[]) {
  const paths: Record<string, string> = { all: "" };
  rows.forEach((row, y) => {
    row.replace(/(.)\1*/g, (run, ch: string, x: number) => {
      if (ch !== ".") paths[ch] = `${paths[ch] ?? ""}M${x} ${y}h${run.length}v1h-${run.length}z`;
      return run;
    });
    row.replace(/[^.]+/g, (run, x: number) => {
      paths.all += `M${x} ${y}h${run.length}v1h-${run.length}z`;
      return run;
    });
  });
  return { paths, width: rows[0].length, height: rows.length };
}
const FRONTS = Object.fromEntries(Object.entries(HOUSES).map(([k, rows]) => [k, pathsOf(rows)])) as Record<HouseFront, ReturnType<typeof pathsOf>>;

function HouseFrontArt({ house, cell, lit = false }: { house: HouseFront; cell: number; lit?: boolean }) {
  const { paths, width, height } = FRONTS[house];
  return (
    <svg className="nav-house" aria-hidden="true" data-lights={lit ? "on" : undefined} width={width * cell + 5} height={height * cell + 4} viewBox={`0 0 ${width + 5 / cell} ${height + 4 / cell}`}>
      <defs>
        <pattern id={`cubes-${house}`} width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M0 0h1v.13h-.87v.87h-.13z" fill="#fff" opacity=".3" />
          <path d="M1 0v1h-1v-.13h.87v-.87z" fill="#2a1208" opacity=".24" />
        </pattern>
      </defs>
      {/* It is as thick as a cube. */}
      {[0.55, 0.4, 0.25, 0.1].map((o) => (
        <path key={o} d={paths.all} transform={`translate(${o} ${o * 0.72})`} fill={o > 0.2 ? "#4a2212" : "#7a4021"} />
      ))}
      {Object.entries(paths).map(([ch, d]) =>
        ch === "all" ? null : <path key={ch} d={d} fill={PAINT[ch] ?? DARK} className={/\d/.test(ch) ? `nav-window nav-window--${ch}` : undefined} />,
      )}
      <path d={paths.all} fill={`url(#cubes-${house})`} />
    </svg>
  );
}

/** The homes of the /tours demo that have a picture (public/tours-preview), without the demo's own panels on it. */
const HOMES = [
  { id: "3f89bbd3", name: "NJ Ranch Home", by: "luxury_scans", src: "/tours-preview/ranch.jpg", at: "79% 79%", zoom: 1.67 },
  { id: "e47d3c98", name: "Mediterranean Villa", by: "havuzsalim", src: "/tours-preview/villa-pool.jpg", at: "72% 53%", zoom: 2.2 },
  { id: "ef1dc612", name: "The Grange Library", by: "artfletch", src: "/tours-preview/library.jpg", at: "80% 75%", zoom: 1.66 },
];

/** A line for each of the four parts of the answer: the shortest true version of the chapter's own promise. */
const PARTS: { id: ChapterId; line: string }[] = [
  { id: "decisions", line: "Pick the one you're facing. Three of four work today, no account needed." },
  { id: "verdict", line: "The verdict, the number behind it, the reason and your next step." },
  { id: "how-it-works", line: "Formulas compute every number." },
  { id: "independence", line: "No commissions and no referral fees." },
];

const PLANS: { house: HouseFront; cell: number; name: string; price: string; per?: string; note: string; href: string }[] = [
  { house: "free", cell: 9, name: "Free", price: "$0", note: "Works today on the sample home", href: "/#demo" },
  { house: "pro", cell: 9, name: "Pro", price: "$9.99", per: "/mo", note: "Not on sale yet. See the sample dashboard", href: "/demo-dashboard-pro" },
  { house: "max", cell: 9, name: "Max", price: "$19.99", per: "/mo", note: "Not on sale yet. See the sample dashboard", href: "/demo-dashboard-max" },
];

const SHEETS: Record<MenuId, (pick: Follow) => ReactNode> = {
  tours: (pick) => (
    <>
      <div className="nav-tours">
        <Link href="/#tours" onClick={(e) => pick(e, "/#tours")} className="nav-film">
          <span className="nav-print">
            <Image src="/media/tour/stills/tour-still-living-v1.jpg" alt="" width={1600} height={900} sizes="300px" quality={60} />
          </span>
          <span className="nav-title">The filmed fly-through</span>
          <span className="nav-line">Scroll a virtual drone through a computer-generated concept home.</span>
        </Link>
        <div>
          <p className="nav-label" id="nav-homes">
            Fly one yourself
          </p>
          <ul aria-labelledby="nav-homes">
            {HOMES.map((h) => (
              <li key={h.id}>
                {/* Plain <a>: /tours is a rewrite to a static page. */}
                <a href={`/tours?home=${h.id}`} className="nav-home">
                  <span className="nav-home__photo">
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
      <SheetFoot note="Demo prices. Scenes under CC BY 4.0, large downloads.">
        <a href="/tours" className="nav-more">
          See all demo homes
        </a>
      </SheetFoot>
    </>
  ),
  how: (pick) => (
    <>
      <div className="nav-how">
        <HouseFrontArt house="four" cell={10} />
        <ul>
          {PARTS.map((p, i) => (
            <li key={p.id}>
              <Link href={`/#${p.id}`} onClick={(e) => pick(e, `/#${p.id}`)} className="nav-part" data-window={i + 1}>
                <span className="nav-title">{getChapter(p.id).name}</span>
                <span className="nav-line">{p.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <SheetFoot note="A working prototype on sample data.">
        <Link href="/#works-today" onClick={(e) => pick(e, "/#works-today")} className="nav-more">
          What works today
        </Link>
      </SheetFoot>
    </>
  ),
  pricing: (pick) => (
    <>
      <ul className="nav-plans">
        {PLANS.map((p) => (
          <li key={p.name}>
            <Link href={p.href} onClick={(e) => pick(e, p.href)} className="nav-plan">
              <HouseFrontArt house={p.house} cell={p.cell} lit={p.name === "Free"} />
              <span className="nav-name">{p.name}</span>
              <span className="nav-price">
                {p.price}
                {p.per ? <small>{p.per}</small> : null}
              </span>
              <span className="nav-line">{p.note}</span>
            </Link>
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
        <Link href="/#founding-list" onClick={(e) => pick(e, "/#founding-list")} className="nav-more">
          {FOUNDING_LIST_CTA}
        </Link>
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
 * "03/07 Get your verdict", centred between the logo and the menu button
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
          {/* textContent reads "03/07 · Get your verdict"; the gap does the visual spacing. */}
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
function ChapterBar({ visible, complete, headerHidden }: { visible: boolean; complete: boolean; headerHidden: boolean }) {
  const { active, progress } = useActiveChapter();
  const activeIndex = complete ? CHAPTERS.length : active ? chapterIndex(active) : -1;
  return (
    <div aria-hidden="true" data-chapter-bar="" data-on={visible ? "" : undefined} data-up={headerHidden ? "" : undefined} className="chapter-bar">
      {CHAPTERS.map((ch, i) => {
        const fill = i < activeIndex ? 1 : i === activeIndex ? progress : 0;
        return (
          <span key={ch.id} data-bar-segment="">
            <span style={{ transform: `scaleX(${fill})` }} />
          </span>
        );
      })}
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
  const at = active ? chapterIndex(active) : -1;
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
                  <span className="menu-row__number">{chapterNumber(ch.id)}</span>
                  <span className="sr-only">{"\u00A0"}</span>
                  <span className="min-w-0">{ch.name}</span>
                  {/* Its window is lit once one has been there. */}
                  <span aria-hidden="true" className="pane" data-lit-pane={i <= at ? "" : undefined} />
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
            <a href="/tours" onClick={onLeave}>
              Drone tour demo
            </a>
          </li>
          <li>
            <Link href="/about" onClick={onLeave}>
              About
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
              <Link href="/dashboard" onClick={onLeave}>
                Dashboard
              </Link>
            </SignedIn>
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
