"use client";

// components/marketing/page/EveningPage.tsx
//
// Every page besides the homepage: another place on the same evening. It has
// the homepage's photographs, light, header and footer, and opens at an hour of
// its own (components/marketing/evening.css).
//
//   <EveningPage hour="late">
//     <EveningSection hour="late" photo="lakeHouse" labelledBy="page-title">
//       <PageOpener title="Plans and pricing" lede="…">…</PageOpener>
//       <div className="photo-body">…what one reads…</div>
//     </EveningSection>
//   </EveningPage>

import type { ReactNode } from "react";
import Footer from "../Footer";
import Header from "../Header";
import type { ChapterHour } from "../chapters/chapters";
import ChapterBackdrop, { type ChapterBackdropProps } from "../chapters/ChapterBackdrop";
import type { PhotoKey } from "../chapters/photos";
import BackToTop from "../light/BackToTop";
import LightLayer from "../light/LightLayer";
import LineReveal from "../motion/LineReveal";
import "../evening.css";
import "./page.css";

export default function EveningPage({ hour, children }: { hour: ChapterHour; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip-link sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header evening={hour} />
      <div className="evening evening-page">
        <main id="main" className="w-full">
          {children}
        </main>
        <div className="page-foot">
          <Footer />
        </div>
      </div>
      <BackToTop />
      <LightLayer />
    </>
  );
}

export interface EveningSectionProps {
  hour: ChapterHour;
  photo: PhotoKey;
  /** How the photo comes in, where that is not the usual way (ChapterBackdrop). */
  zoom?: ChapterBackdropProps["zoom"];
  /** The id of its heading. */
  labelledBy: string;
  id?: string;
  className?: string;
  children: ReactNode;
}

/** A stretch of the page at one hour, with one photo behind all of it. */
export function EveningSection({ hour, photo, zoom, labelledBy, id, className = "", children }: EveningSectionProps) {
  const light = hour === "dawn";
  return (
    <section
      id={id}
      data-hour={hour}
      data-theme={light ? "ivory" : "ink"}
      aria-labelledby={labelledBy}
      className={`chapter chapter--photo ${light ? "" : "mk-focus-dark"} ${className}`}
    >
      {/* The section with the page's title is its first screen. */}
      <ChapterBackdrop photo={photo} zoom={zoom} first={labelledBy === "page-title"} />
      {children}
    </section>
  );
}

export interface PageOpenerProps {
  title: string;
  /** Default "page-title". BackToTop and the header move focus here. */
  titleId?: string;
  lede?: ReactNode;
  onDark?: boolean;
  /** Under the lede: tags, a button. */
  children?: ReactNode;
}

/** The page's first screen: its name, large on the photo, in the letters of the logo. */
export function PageOpener({ title, titleId = "page-title", lede, onDark = true, children }: PageOpenerProps) {
  return (
    <div className="page-open" data-tone={onDark ? "dark" : "light"}>
      <div className="page-open__in" data-quiet="">
        <h1 id={titleId} tabIndex={-1} data-page-title="" className="title">
          <LineReveal text={title} start="top bottom" />
        </h1>
        {lede ? <div className="lede page-open__lede">{lede}</div> : null}
        {children ? <div className="page-open__more">{children}</div> : null}
      </div>
    </div>
  );
}
