// components/marketing/tours/TourPreview.tsx
//
// The 3D walk-through while it is closed: the film's own first picture in its
// 16:9 window, the button that opens it and what to expect. The picture can be
// pressed too, for a mouse or a finger; the button is the one control for
// everybody else, so the picture has no name and no place in the Tab order.
//
// It stays in the page, unseen, while the walk-through is open (tours.css): the
// button can take the focus back at once. Without JavaScript it is not shown,
// and the slide show is there instead.

import Image from "next/image";
import type { RefObject } from "react";
import { buttonProps } from "../ui";
import { TOUR_COPY, TOUR_MEDIA } from "../chapters/tourData";

const POSTER = TOUR_MEDIA.landscape.poster;

interface TourPreviewProps {
  buttonRef: RefObject<HTMLButtonElement>;
  /** Only the film takes a minute of scrolling; the slide show does not. */
  calm: boolean;
  onStart: () => void;
}

export default function TourPreview({ buttonRef, calm, onStart }: TourPreviewProps) {
  // Outlined: the filled button of this chapter is the one into the dashboard.
  const outline = buttonProps("outlineDark");
  return (
    <>
      <div className="tours-window" data-rise="" aria-hidden="true" onClick={onStart}>
        <Image src={POSTER.src} alt="" fill quality={70} sizes="(min-width: 1440px) 800px, (min-width: 1024px) 58vw, 100vw" style={{ objectFit: "cover" }} />
      </div>
      <div className="tours-start" data-rise="">
        <button ref={buttonRef} type="button" className={outline.className} style={outline.style} data-tour-start="" onClick={onStart}>
          <span>{TOUR_COPY.start}</span>
        </button>
        <p>{calm ? TOUR_COPY.startNoteStills : TOUR_COPY.startNote}</p>
      </div>
    </>
  );
}
