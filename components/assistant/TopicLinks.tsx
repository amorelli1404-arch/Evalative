"use client";

/**
 * components/assistant/TopicLinks.tsx
 *
 * Where an answer leads. Inside a dashboard a page opens in the dashboard that
 * is open, with its figures; anywhere else, in the sample.
 */

import Link from "next/link";
import type { MouseEvent } from "react";
import { DECISION_PARAM, VIEW_PARAM } from "../../lib/viewUrl";
import { findView } from "./findView";
import { isDashboard, leaveErrand, SAMPLE_DASHBOARD } from "./openAssistant";
import { startQuickGuide } from "./startQuickGuide";
import type { TopicLink } from "./topics";

interface TopicLinksProps {
  links: readonly TopicLink[];
  pathname: string;
  onWalk: () => void;
  /** A link was followed on this very page. */
  onLeave: (isOnThisPage: boolean) => void;
}

export const isPlainClick = (event: MouseEvent) => !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0);

/** The dashboard's shell follows the address on popstate (lib/viewUrl.ts). */
function openInPlace(href: string): void {
  window.history.pushState(null, "", href);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "auto" });
}

export default function TopicLinks({ links, pathname, onWalk, onLeave }: TopicLinksProps) {
  return (
    <ul className="ask-links">
      {links.map((link) => (
        <li key={link.label}>{renderLink(link)}</li>
      ))}
    </ul>
  );

  function renderLink(link: TopicLink) {
    if ("act" in link) {
      const isHere = link.act === "walk" ? pathname === "/" : isDashboard(pathname);
      if (isHere) {
        const run = link.act === "walk" ? onWalk : () => (onLeave(true), void startQuickGuide());
        return (
          <button type="button" onClick={run}>
            {link.label}
          </button>
        );
      }
      return (
        <Link
          href={link.act === "walk" ? "/" : SAMPLE_DASHBOARD}
          prefetch={false}
          onClick={(event) => {
            if (!isPlainClick(event)) return; // a new tab: nothing is left behind for this one
            leaveErrand(link.act);
            onLeave(false);
          }}
        >
          {link.label}
        </Link>
      );
    }
    if ("view" in link) {
      const query = `?${VIEW_PARAM}=${link.view}${link.decision ? `&${DECISION_PARAM}=${link.decision}` : ""}`;
      // The Pro sample has no Max pages.
      const isHere = isDashboard(pathname) && !(pathname.endsWith("-pro") && findView(link.view)?.maxOnly);
      const href = `${isHere ? pathname : SAMPLE_DASHBOARD}${query}`;
      return (
        <Link
          href={href}
          prefetch={false}
          onClick={(event) => {
            if (!isPlainClick(event)) return;
            if (isHere) {
              event.preventDefault();
              openInPlace(href);
            }
            onLeave(isHere);
          }}
        >
          {link.label}
        </Link>
      );
    }
    const { href, label } = link;
    // The flight is a page of its own, without the site's scripts; a mail address is no page at all.
    if (href === "/flight" || href.startsWith("mailto:")) return <a href={href}>{label}</a>;
    const hash = href.startsWith("/#") ? href.slice(2) : null;
    return (
      <Link
        href={href}
        prefetch={false}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          if (hash && pathname === "/") {
            event.preventDefault();
            void import("../marketing/ProgressRail").then(({ scrollToChapter }) => scrollToChapter(hash));
          }
          onLeave(hash !== null && pathname === "/");
        }}
      >
        {label}
      </Link>
    );
  }
}
