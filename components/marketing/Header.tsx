"use client";

import { useCallback, useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, UserButton } from "@clerk/nextjs";
import { BOOK_DEMO } from "../../lib/plan";
import Logo from "./Logo";
import { ChapterLabel, ChapterList } from "./chapters/ChapterNav";
import type { ChapterHour, ChapterId } from "./chapters/chapters";
import { useActiveChapterId, useOverEnd } from "./chapters/useActiveChapter";
import { isModifiedClick, scrollToChapter } from "./ProgressRail";
import AccountLink from "./site-header/AccountLink";
import { ChapterBar, RunningHead } from "./site-header/ChapterMarks";
import MainNav from "./site-header/MainNav";
import MobileMenu from "./site-header/MobileMenu";
import { useCoverButtonGone, useGoingDown, useMainButtonInView, useHourUnderBar, useLinger, useScrolled } from "./site-header/headerHooks";
import type { Follow } from "./site-header/navItems";
import { useHeaderPanel } from "./site-header/useHeaderPanel";
import "./nav.css";

const PANEL_LEAVES = 170; // ms, nav.css

/** On the homepage, links to a place on it scroll there smoothly and move the focus to it. */
function useFollow(home: boolean): Follow {
  return useCallback<Follow>(
    (e, href) => {
      if (!home || isModifiedClick(e) || !href.includes("#")) return;
      if (scrollToChapter(href.slice(href.indexOf("#") + 1))) e.preventDefault();
    },
    [home],
  );
}

/** "Log in", or the way to one's own dashboard, and the button. */
function HeaderAccount({ filled }: { filled: boolean }) {
  // Clerk may be there before React is: the first render is the server's, then Clerk is asked.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="header-account">
      {/* The same width before and after Clerk loads, so nothing beside it moves. */}
      <div className="header-auth">
        {mounted ? (
          <>
            <AccountLink className="header-link" loadingClassName="header-link header-link--late" />
            <SignedIn>
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </>
        ) : (
          <Link href="/sign-in" className="header-link header-link--late">
            Log in
          </Link>
        )}
      </div>
      <Link href={BOOK_DEMO.href} className="header-cta mk-btn" data-filled={filled ? "" : undefined}>
        <span>{BOOK_DEMO.label}</span>
      </Link>
    </div>
  );
}

interface HeaderProps {
  /** Homepage only: the links stand on the cover without a bar. */
  overlay?: boolean;
  /** The first hour of the other pages of the evening (page/EveningPage.tsx). */
  evening?: ChapterHour;
}

/**
 * components/marketing/Header.tsx (shared by every page)
 *
 * The team's wordmark, five plain links, "Log in" and one button. `overlay`: on
 * the cover the links stand on the morning sky without a bar, and the large
 * name of the cover takes the logo's place; it travels up here as one scrolls,
 * and the bar comes with it (nav.css, cover/useCoverMotion.ts): light with the
 * navy logo over the bright sky, dark glass over everything after it.
 *
 * "Book a demo" is an outline while the cover's own button or another main one
 * of the page is on the screen: never two filled buttons at once.
 *
 * Below 1280px (xl), where the ProgressRail is not shown, the bar carries a
 * centred chapter label on the homepage ("02/05 The dashboard", after the
 * cover) that opens a short list of the chapters (chapters/ChapterNav.tsx), and
 * a thin progress bar sits on its lower edge. The menu and that list are never
 * open together. The progress bar is a sibling of the <header>, not a child, so
 * it stays at the top when the header slides away.
 *
 * On the homepage's last page the header hides on scroll down and shows on
 * scroll up, at every width; never with a panel open or while the focus is
 * inside it. Under reduced motion it does so at once (nav.css).
 */
export default function Header({ overlay = false, evening }: HeaderProps) {
  const home = overlay;
  const pathname = usePathname();
  const { panel, press, closePanel, toggleRef, labelRef, menuRef, listRef } = useHeaderPanel();
  const open = panel === "menu";

  const activeId = useActiveChapterId();
  const overEnd = useOverEnd();
  const active = home ? activeId : null;
  const hour = useHourUnderBar(home || Boolean(evening), evening ?? "dawn");
  const coverButtonGone = useCoverButtonGone(home);
  const mainButtonInView = useMainButtonInView();
  const scrolled = useScrolled(home);
  const [goingDown, setGoingDown] = useGoingDown(home);
  const follow = useFollow(home);

  const onChapter = (e: MouseEvent<HTMLAnchorElement>, id: ChapterId) => {
    if (!isModifiedClick(e)) closePanel(false);
    follow(e, `#${id}`);
  };

  const menuThere = useLinger(open, PANEL_LEAVES);
  const listThere = useLinger(panel === "chapters", PANEL_LEAVES);
  const paper = !(home || evening) || hour === "dawn";
  const hidden = home && goingDown && overEnd && !panel;
  const showChapterUi = home && active !== null && !overEnd;

  return (
    <>
      <header
        data-site-header=""
        data-hidden={hidden ? "" : undefined}
        data-overlay={overlay ? "" : undefined}
        data-top={overlay && !scrolled && !panel ? "" : undefined}
        data-open={panel ? "" : undefined}
        data-tone={paper ? "paper" : "ink"}
        data-hour={home || evening ? hour : undefined}
        className={`site-header ${overlay || evening ? "fixed" : "sticky"} left-0 top-0 z-50 w-full ${paper ? "" : "mk-focus-dark"}`}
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
              expanded={panel === "chapters"}
              onPress={() => press("chapters")}
            />
          ) : null}

          <MainNav pathname={pathname} active={active} follow={follow} />
          <HeaderAccount filled={coverButtonGone && !mainButtonInView} />

          <button
            ref={toggleRef}
            type="button"
            className="header-menu mk-press"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => press("menu")}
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

        {listThere ? <ChapterList listRef={listRef} active={active} open={panel === "chapters"} onChoose={onChapter} /> : null}
        {menuThere ? (
          <MobileMenu menuRef={menuRef} open={open} pathname={pathname} active={active} follow={follow} onLeave={() => closePanel(false)} />
        ) : null}
      </header>

      {home ? <ChapterBar visible={active !== null || overEnd} headerHidden={hidden} /> : null}
    </>
  );
}
