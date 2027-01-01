"use client";

// components/marketing/site-header/MainNav.tsx
//
// The links in the middle of the bar, from 1280px. The item of the open page,
// or of the chapter being read, keeps a gold line; a soft light slides to the
// one the mouse points at (nav.css).

import { useCallback, useRef, type RefObject } from "react";
import Link from "next/link";
import type { ChapterId } from "../chapters/chapters";
import { NAV_ITEMS, currentPage, hrefOn, isHere, type Follow } from "./navItems";

/** Moves the light to an item; null puts it out. */
function useGlide(light: RefObject<HTMLSpanElement | null>) {
  return useCallback(
    (item: HTMLElement | null) => {
      const el = light.current;
      if (!el) return;
      if (!item) {
        delete el.dataset.on;
        return;
      }
      const place = () => {
        el.style.setProperty("--l", `${item.offsetLeft}px`);
        el.style.setProperty("--r", `${item.offsetLeft + item.offsetWidth}px`);
      };
      if (el.dataset.on === undefined) {
        // It lights up where it is needed; it does not come from where it went out.
        el.style.transition = "none";
        place();
        void el.offsetWidth;
        el.style.transition = "";
      }
      place();
      el.dataset.on = "";
    },
    [light],
  );
}

interface MainNavProps {
  pathname: string | null;
  active: ChapterId | null;
  follow: Follow;
}

export default function MainNav({ pathname, active, follow }: MainNavProps) {
  const light = useRef<HTMLSpanElement>(null);
  const glide = useGlide(light);
  return (
    <nav aria-label="Main" className="header-nav" onPointerLeave={() => glide(null)}>
      <span ref={light} aria-hidden="true" className="nav-glide" />
      <ul>
        {NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <Link
              href={hrefOn(item, pathname)}
              className="nav-top"
              aria-current={currentPage(item, pathname)}
              data-held={isHere(item, pathname, active) ? "" : undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && glide(e.currentTarget)}
              onClick={(e) => follow(e, item.href)}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
