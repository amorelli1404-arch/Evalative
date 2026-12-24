"use client";

import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { isModifiedClick } from "../ProgressRail";
import { openTour, useWarmTour } from "./openTour";

/**
 * components/marketing/quick-tour/TourButton.tsx
 *
 * "Quick tour" on the cover. The server sends a plain link to the chapter
 * about the dashboard, so it leads somewhere without JS and before the
 * scripts are there. Then the same element becomes the button of a dialog.
 */
export default function TourButton({ className }: { className: string }) {
  const [isButton, setIsButton] = useState(false);
  useEffect(() => setIsButton(true), []);
  const warming = useWarmTour();

  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (isModifiedClick(event)) return;
    event.preventDefault();
    openTour(event.currentTarget);
  };
  // Enter presses a link by itself, Space only a button.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) openTour(event.currentTarget);
  };

  return (
    <a href="#dashboard" className={className} {...(isButton ? { role: "button", "aria-haspopup": "dialog" as const } : {})} {...warming} onClick={onClick} onKeyDown={onKeyDown}>
      Take a tour
    </a>
  );
}
