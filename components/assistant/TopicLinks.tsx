"use client";

/**
 * components/assistant/TopicLinks.tsx
 *
 * Where an answer leads. Inside a dashboard a page opens in the dashboard that
 * is open, with its figures; anywhere else, in the sample.
 */

import Link from "next/link";
import type { MouseEvent } from "react";
import { SEE_SAMPLE } from "../../lib/plan";
import { VIEW_PARAM } from "../../lib/viewUrl";
import { isDashboard, leaveErrand } from "./openAssistant";
import type { TopicLink } from "./topics";

interface TopicLinksProps {
  links: readonly TopicLink[];
  pathname: string;
  onWalk: () => void;
  /** A link was followed on this very page. */
  onLeave: (isOnThisPage: boolean) => void;
}

const isPlainClick = (event: MouseEvent) => !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0);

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
      if (pathname === "/") {
        return (
          <button type="button" onClick={onWalk}>
            {link.label}
          </button>
        );
      }
      return (
        <Link
          href="/"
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
      const query = `?${VIEW_PARAM}=${link.view}`;
      const isHere = isDashboard(pathname);
      const href = `${isHere ? pathname : SEE_SAMPLE.href}${query}`;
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
    // A mail address is no page at all.
    if (href.startsWith("mailto:")) return <a href={href}>{label}</a>;
    // The 3D flight is a page of its own, outside the app (public/flight).
    if (href === "/flight") return <a href={href}>{label}</a>;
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
