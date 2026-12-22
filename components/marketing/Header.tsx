"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Logo from "./Logo";
import { CHAPTERS, CHAPTER_COUNT_LABEL, chapterIndex, chapterLabel, chapterNumber, getChapter, type ChapterId } from "./chapters/chapters";
import { useActiveChapter, useActiveChapterId, useOverFooter } from "./chapters/useActiveChapter";
import { chapterIdFromHref, isModifiedClick, scrollToChapter, useCinemaActive } from "./ProgressRail";
import "./cover/pill.css";

/**
 * Homepage anchors are written as "/#..." so they work from every page.
 * /tours is a static HTML rewrite, so it needs a plain <a> (hard
 * navigation), never next/link.
 *
 * Five items in page order (build-spec §4.4). "Drone tours" is chapter 01,
 * right after the cover (owner's final decision).
 */
type NavLink = { href: string; label: string; plain?: boolean };

const NAV_LINKS: NavLink[] = [
  { href: "/#tours", label: "Drone tours" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/about", label: "About" },
];

const CTA_HREF = "/#demo";
const CTA_LABEL = "Try the sample";

/** Desktop header from 1280px (xl). Below it: logo, chapter label, menu button. */
const DESKTOP_QUERY = "(min-width: 1280px)";
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

function NavAnchor({
  link,
  className,
  style,
  onClick,
  current,
}: {
  link: NavLink;
  className: string;
  style: CSSProperties;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
  current: boolean;
}) {
  const common = { className, style, onClick, "aria-current": current ? ("page" as const) : undefined };
  return link.plain ? (
    <a href={link.href} {...common}>
      {link.label}
    </a>
  ) : (
    <Link href={link.href} {...common}>
      {link.label}
    </Link>
  );
}

/**
 * components/marketing/Header.tsx (shared by every page)
 *
 * `overlay` (homepage only): over the cover the header is a floating ink pill
 * with the name, the links and "Log in". After 24px of scroll it opens out
 * into the white full-width bar, where "Try the sample" appears: the cover has
 * its own button, so there is never a second one next to it. The parts only
 * move by transform (cover/pill.css), so nothing is laid out again. Every
 * other page renders the solid sticky header.
 *
 * Homepage chapter navigation (build-spec §4.3, §4.4, D13):
 * - The menu-button pattern runs below 1280px (xl), where the desktop
 *   ProgressRail is not shown. There the header carries a centred chapter
 *   label ("03/07 · Get your verdict", after the cover) that opens the menu
 *   on its "On this page" group, and a 2px bar of 8 segments sits at the
 *   header's bottom edge.
 * - The bar is a sibling layer of the <header>, not a child, so it stays
 *   pinned at top: 0 when the header slides away.
 * - Inside the 01 film track (CinematicTour's `evalative:cinema` event)
 *   the header hides on scroll down and shows on scroll up, at every
 *   width; never under reduced motion, with the menu open, or while focus
 *   is inside it.
 * - The nav link of the active chapter keeps its link-sweep underline open
 *   (visual only; aria-current stays "page" for real pages).
 *
 * The auth cluster has a fixed width so Clerk's late client render can't
 * shift the nav (design brief §2.15). Clerk's SignUpButton lives in the
 * Pricing section's Free card only.
 */
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const home = overlay;
  const [open, setOpen] = useState(false);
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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeMenu]);

  // Close the menu if the viewport grows to the desktop header.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [open]);

  /** On the homepage, chapter links scroll smoothly and focus the chapter's h2. */
  const onChapterLinkClick = (e: MouseEvent<HTMLAnchorElement>, href: string, afterwards?: () => void) => {
    if (!home || isModifiedClick(e)) return;
    const id = chapterIdFromHref(href);
    if (!id) return;
    afterwards?.();
    if (scrollToChapter(id)) e.preventDefault();
  };

  const solid = !overlay || scrolled || open;
  const ink = solid ? C.ink : C.onDark;
  const hidden = hiddenByScroll && !open;
  const showChapterUi = home && active !== null && !overFooter;

  return (
    <>
      <header
        data-site-header=""
        data-hidden={hidden ? "" : undefined}
        data-pill={solid ? undefined : ""}
        className={`${overlay ? "fixed" : "sticky"} left-0 top-0 z-50 w-full ${solid ? "" : "mk-focus-dark"}`}
        onFocusCapture={() => setHiddenByScroll(false)}
        style={{
          // Opaque when solid (not translucent), transparent over the hero.
          // 0.998 looks white, but keeps Chrome without a GPU from cropping the cover's WebGL layer under it.
          backgroundColor: solid ? (overlay ? "rgba(255,255,255,0.998)" : C.white) : "rgba(255,255,255,0)",
          borderBottom: `1px solid ${solid ? C.hairlineOnLight : "rgba(255,255,255,0)"}`,
          transform: hidden ? "translateY(-100%)" : "none",
          transition: "background-color 200ms ease, border-color 200ms ease, transform var(--dur-ui) var(--ease-ui)",
        }}
      >
        <div className="header-row relative mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12 xl:h-[68px] xl:gap-6">
          {overlay ? <span aria-hidden="true" className="header-pill" /> : null}
          <Link href="/" aria-label="Evalative home" className="header-logo mk-press relative inline-flex min-h-[44px] shrink-0 items-center">
            {/* Phones: the mark alone while the chapter label shows, so the label fits on one line. */}
            <Logo onDark={!solid} compactBelow480={home && showChapterUi} />
          </Link>

          {home ? (
            <ChapterLabel
              buttonRef={labelRef}
              active={active}
              visible={showChapterUi}
              expanded={open}
              onOpen={() => (open ? closeMenu(true) : openMenu(labelRef.current, true))}
            />
          ) : null}

          <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-[32px] xl:flex">
            {NAV_LINKS.map((link) => {
              const current = !link.href.includes("#") && pathname === link.href;
              const chapter = home ? chapterIdFromHref(link.href) : null;
              const held = chapter !== null && chapter === active;
              return (
                <NavAnchor
                  key={link.href}
                  link={link}
                  current={current}
                  onClick={(e) => onChapterLinkClick(e, link.href)}
                  className={`link-sweep inline-flex min-h-[44px] items-center whitespace-nowrap text-[14px] ${held ? "after:!origin-left after:!scale-x-100" : ""}`}
                  style={{ fontFamily: F.sans, color: ink, fontWeight: current ? 600 : 500, transition: "color 200ms ease" }}
                />
              );
            })}
          </nav>

          <div className="header-account hidden shrink-0 items-center gap-4 xl:flex">
            {/* Fixed-width auth slot: empty until Clerk loads, same width after. */}
            <div className="flex w-[160px] items-center justify-end gap-4">
              <SignedOut>
                <SignInButton mode="modal">
                  <button type="button" className="link-sweep inline-flex min-h-[44px] items-center text-[14px]" style={{ fontFamily: F.sans, color: ink, fontWeight: 500 }}>
                    Log in
                  </button>
                </SignInButton>
              </SignedOut>
              <SignedIn>
                <Link href="/dashboard" className="link-sweep inline-flex min-h-[44px] items-center text-[14px]" style={{ fontFamily: F.sans, color: ink, fontWeight: 500 }}>
                  Dashboard
                </Link>
                <UserButton afterSignOutUrl="/" />
              </SignedIn>
            </div>
            <Link
              href={CTA_HREF}
              className="header-cta mk-btn inline-flex min-h-[44px] w-[148px] items-center justify-center whitespace-nowrap text-[14px] font-semibold"
              style={{ fontFamily: F.sans, borderRadius: 2, backgroundColor: C.ink, color: C.white, border: `1px solid ${C.ink}` }}
            >
              {CTA_LABEL}
            </Link>
          </div>

          <button
            ref={toggleRef}
            type="button"
            className="header-menu mk-press relative -mr-2 flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-[5px] xl:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => (open ? closeMenu(true) : openMenu(toggleRef.current, false))}
          >
            <span aria-hidden="true" style={{ width: 22, height: 1.5, background: ink, transition: "transform 200ms ease", transform: open ? "translateY(6.5px) rotate(45deg)" : "none" }} />
            <span aria-hidden="true" style={{ width: 22, height: 1.5, background: ink, transition: "opacity 150ms ease", opacity: open ? 0 : 1 }} />
            <span aria-hidden="true" style={{ width: 22, height: 1.5, background: ink, transition: "transform 200ms ease", transform: open ? "translateY(-6.5px) rotate(-45deg)" : "none" }} />
          </button>
        </div>

        {open && (
          <nav
            id="mobile-menu"
            ref={menuRef}
            aria-label="Main"
            className="max-h-[calc(100dvh-56px)] overflow-y-auto xl:hidden"
            style={{ backgroundColor: C.white, borderTop: `1px solid ${C.hairlineOnLight}` }}
          >
            <div className="mx-auto flex w-full max-w-[1200px] flex-col px-5 pb-6 sm:px-8 lg:px-12">
              {home ? (
                <HomeMenu
                  active={active}
                  onChapter={(e, id) => onChapterLinkClick(e, `#${id}`, () => closeMenu(false))}
                  onLeave={() => closeMenu(false)}
                />
              ) : (
                NAV_LINKS.map((link) => {
                  const current = !link.href.includes("#") && pathname === link.href;
                  return (
                    <NavAnchor
                      key={link.href}
                      link={link}
                      current={current}
                      onClick={() => closeMenu(false)}
                      className="flex min-h-[48px] items-center text-[16px]"
                      style={{ fontFamily: F.sans, color: C.ink, fontWeight: current ? 600 : 500, borderBottom: `1px solid ${C.hairlineOnLight}` }}
                    />
                  );
                })
              )}
              <div className="mt-5 grid grid-cols-2 gap-3">
                {home ? null : (
                  <>
                    <SignedOut>
                      <SignInButton mode="modal">
                        <button
                          type="button"
                          onClick={() => closeMenu(false)}
                          className="mk-btn min-h-[48px] text-[15px] font-semibold"
                          style={{ fontFamily: F.sans, color: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}
                        >
                          Log in
                        </button>
                      </SignInButton>
                    </SignedOut>
                    <SignedIn>
                      <Link
                        href="/dashboard"
                        onClick={() => closeMenu(false)}
                        className="mk-btn inline-flex min-h-[48px] items-center justify-center text-[15px] font-semibold"
                        style={{ fontFamily: F.sans, color: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}
                      >
                        Dashboard
                      </Link>
                    </SignedIn>
                  </>
                )}
                <Link
                  href={CTA_HREF}
                  onClick={() => closeMenu(false)}
                  className={`mk-btn inline-flex min-h-[48px] items-center justify-center text-[15px] font-semibold ${home ? "col-span-2" : "col-start-2"}`}
                  style={{ fontFamily: F.sans, color: C.white, backgroundColor: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}
                >
                  {CTA_LABEL}
                </Link>
              </div>
              {home ? null : (
                <SignedIn>
                  <div className="mt-4 flex min-h-[44px] items-center gap-3">
                    <UserButton afterSignOutUrl="/" />
                    <span className="text-[14px]" style={{ fontFamily: F.sans, color: C.ink }}>
                      Account
                    </span>
                  </div>
                </SignedIn>
              )}
            </div>
          </nav>
        )}
      </header>

      {home ? <ChapterBar visible={active !== null || overFooter} complete={overFooter} headerHidden={hidden} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Homepage pieces                                                     */
/* ------------------------------------------------------------------ */

/**
 * "03/07 · Get your verdict", centred between the logo and the menu button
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
  const [shownId, setShownId] = useState<ChapterId | null>(active);
  useEffect(() => {
    if (active) setShownId(active);
  }, [active]);
  const id = active ?? shownId;

  return (
    <div className="flex min-w-0 flex-1 justify-center xl:hidden">
      {id ? (
        <button
          ref={buttonRef}
          type="button"
          data-chapter-label=""
          aria-expanded={expanded}
          aria-controls="mobile-menu"
          aria-label={`${chapterLabel(id)}, open the chapter list`}
          onClick={onOpen}
          className="mk-press inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 px-2"
          style={{
            opacity: visible ? 1 : 0,
            visibility: visible ? "visible" : "hidden",
            transition: "opacity 200ms var(--ease-ui), visibility 200ms",
            color: C.ink,
          }}
        >
          <span className="shrink-0" style={{ fontFamily: F.mono, fontWeight: 500, fontSize: "12px", letterSpacing: "0.04em", fontVariantNumeric: "tabular-nums", color: C.goldText }}>
            {chapterNumber(id)}/{CHAPTER_COUNT_LABEL}
          </span>
          {/* textContent reads "03/07 · Get your verdict"; the flex gap does the visual spacing. */}
          <span className="shrink-0" style={{ fontFamily: F.sans, fontSize: "13px", color: C.inkMuted }}>
            {" · "}
          </span>
          {/* One line: below 480px the logo drops its wordmark to make room (ellipsis only as a last resort). */}
          <span className="min-w-0 truncate whitespace-nowrap text-left" style={{ fontFamily: F.sans, fontWeight: 500, fontSize: "13px", lineHeight: 1.15 }}>
            {getChapter(id).name}
          </span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * The 2px progress bar (8 segments, 2px gaps; aria-hidden). Done segments
 * are gold, the active one fills with scaleX(progress), upcoming ones are
 * hairline. Its own fixed layer at the header's bottom edge, moved to
 * top: 0 while the header is hidden. Below 1280px only.
 */
function ChapterBar({ visible, complete, headerHidden }: { visible: boolean; complete: boolean; headerHidden: boolean }) {
  const { active, progress } = useActiveChapter();
  const activeIndex = complete ? CHAPTERS.length : active ? chapterIndex(active) : -1;
  return (
    <div
      aria-hidden="true"
      data-chapter-bar=""
      className="pointer-events-none fixed inset-x-0 z-50 flex gap-[2px] print:hidden xl:hidden"
      style={{
        top: headerHidden ? 0 : 55,
        height: 2,
        opacity: visible ? 1 : 0,
        transition: "opacity 200ms var(--ease-ui), top var(--dur-ui) var(--ease-ui)",
      }}
    >
      {CHAPTERS.map((ch, i) => {
        const fill = i < activeIndex ? 1 : i === activeIndex ? progress : 0;
        return (
          <span key={ch.id} data-bar-segment="" className="relative h-full flex-1 overflow-hidden" style={{ backgroundColor: C.hairlineOnLight }}>
            <span className="absolute inset-0 origin-left" style={{ backgroundColor: C.gold, transform: `scaleX(${fill})` }} />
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
  const groupTitle = "mt-5 mb-1 uppercase";
  const groupTitleStyle: CSSProperties = { fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.12em", color: C.goldText };
  const row = "flex min-h-[48px] items-center text-[16px]";
  const rowStyle: CSSProperties = { fontFamily: F.sans, color: C.ink, borderBottom: `1px solid ${C.hairlineOnLight}` };

  return (
    <>
      <div role="group" aria-labelledby="menu-on-this-page" data-menu-chapters="">
        <p id="menu-on-this-page" className={groupTitle} style={groupTitleStyle}>
          On this page
        </p>
        <ol>
          {CHAPTERS.map((ch) => {
            const current = ch.id === active;
            return (
              <li key={ch.id}>
                <a
                  href={`#${ch.id}`}
                  aria-current={current ? "location" : undefined}
                  onClick={(e) => onChapter(e, ch.id)}
                  className={`${row} gap-3`}
                  style={{ ...rowStyle, fontWeight: current ? 600 : 500 }}
                >
                  <span
                    className="inline-flex w-7 shrink-0"
                    style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, fontVariantNumeric: "tabular-nums", color: current ? C.ink : C.goldText }}
                  >
                    {chapterNumber(ch.id)}
                  </span>
                  <span className="sr-only">{"\u00A0"}</span>
                  <span className="min-w-0">{ch.name}</span>
                  {current ? <span aria-hidden="true" className="ml-auto block h-[2px] w-6 shrink-0" style={{ backgroundColor: C.gold }} /> : null}
                </a>
              </li>
            );
          })}
        </ol>
      </div>

      <div role="group" aria-labelledby="menu-more">
        <p id="menu-more" className={groupTitle} style={groupTitleStyle}>
          More
        </p>
        <ul>
          <li>
            <a href="/tours" onClick={onLeave} className={row} style={{ ...rowStyle, fontWeight: 500 }}>
              Drone tour demo
            </a>
          </li>
          <li>
            <Link href="/about" onClick={onLeave} className={row} style={{ ...rowStyle, fontWeight: 500 }}>
              About
            </Link>
          </li>
          <li>
            <SignedOut>
              <SignInButton mode="modal">
                <button type="button" onClick={onLeave} className={`${row} w-full text-left`} style={{ ...rowStyle, fontWeight: 500 }}>
                  Log in
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <Link href="/dashboard" onClick={onLeave} className={row} style={{ ...rowStyle, fontWeight: 500 }}>
                Dashboard
              </Link>
              <div className="flex min-h-[48px] items-center gap-3" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <UserButton afterSignOutUrl="/" />
                <span className="text-[14px]" style={{ fontFamily: F.sans, color: C.ink }}>
                  Account
                </span>
              </div>
            </SignedIn>
          </li>
        </ul>
      </div>
    </>
  );
}
