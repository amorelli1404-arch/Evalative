"use client";

import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { isModifiedClick } from "../ProgressRail";
import { openTour, useWarmTour } from "./openTour";

/**
 * components/marketing/quick-tour/TourButton.tsx
 *
 * "Take a tour" beside the homepage's three steps (independence/Steps.tsx). The
 * server sends a plain link to the pictures of the dashboard on /about, so it
 * leads somewhere without JS and before the scripts are there. Then the same
 * element becomes the button of a dialog.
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
    <a href="/about#dashboard" className={className} {...(isButton ? { role: "button", "aria-haspopup": "dialog" as const } : {})} {...warming} onClick={onClick} onKeyDown={onKeyDown}>
      Take a tour
    </a>
  );
}
