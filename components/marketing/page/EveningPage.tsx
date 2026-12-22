"use client";

// components/marketing/page/EveningPage.tsx
//
// Every page besides the homepage: another place on the same evening. It has
// the homepage's sky, storm, light, header and footer, and opens at an hour of
// its own (components/marketing/evening.css).
//
//   <EveningPage hour="late">
//     <EveningSection hour="late" photo="lakeHouse" labelledBy="page-title">
//       <PageOpener title="Plans and pricing" lede="…" house="colonial">…</PageOpener>
//       <div className="photo-body">…what one reads, on paper…</div>
//     </EveningSection>
//   </EveningPage>

import type { ReactNode } from "react";
import Footer from "../Footer";
import Header from "../Header";
import type { ChapterHour } from "../chapters/chapters";
import ChapterBackdrop from "../chapters/ChapterBackdrop";
import type { PhotoKey } from "../chapters/photos";
import BackToTop from "../light/BackToTop";
import LightLayer from "../light/LightLayer";
import LineReveal from "../motion/LineReveal";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../tokens";
import HouseSlot, { type Hour } from "../voxels/HouseSlot";
import VoxelLayer from "../voxels/VoxelLayer";
import type { ShapeName } from "../voxels/names";
import "../evening.css";
import "../street.css";
import "../dawn.css";
import "./page.css";

export default function EveningPage({ hour, children }: { hour: ChapterHour; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[60] focus-visible:bg-white focus-visible:px-4 focus-visible:py-2">
        Skip to content
      </a>
      <Header evening={hour} />
      <div className="evening evening-page">
        <VoxelLayer />
        <main id="main" className="w-full">
          {children}
        </main>
        <div className="page-foot">
          <LitStreet />
          <Footer />
        </div>
      </div>
      <BackToTop />
      <LightLayer />
    </>
  );
}

/** A street of the site's own cube houses with their windows lit (street.css). */
function LitStreet() {
  return (
    <div className="chapter-street" aria-hidden="true">
      <span className="chapter-street__far" />
      <span className="chapter-street__near" />
      <span className="chapter-street__lit" />
    </div>
  );
}

export interface EveningSectionProps {
  hour: ChapterHour;
  photo: PhotoKey;
  /** The id of its heading. */
  labelledBy: string;
  id?: string;
  /** It begins behind the street of lit houses. */
  street?: boolean;
  className?: string;
  children: ReactNode;
}

/** A stretch of the page at one hour, with one photo behind all of it. */
export function EveningSection({ hour, photo, labelledBy, id, street, className = "", children }: EveningSectionProps) {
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
      <ChapterBackdrop photos={[photo]} first={labelledBy === "page-title"} />
      {street ? <LitStreet /> : null}
      {children}
    </section>
  );
}

export interface PageOpenerProps {
  title: string;
  /** Default "page-title". BackToTop and the header move focus here. */
  titleId?: string;
  lede?: ReactNode;
  /** The cube house that builds itself beside the title. */
  house?: ShapeName;
  houseHour?: Hour;
  yaw?: number;
  onDark?: boolean;
  /** Under the lede: tags, a button. */
  children?: ReactNode;
}

/** The page's first screen: its name cut from the same block as the word on the cover, and one house. */
export function PageOpener({ title, titleId = "page-title", lede, house, houseHour = "night", yaw, onDark = true, children }: PageOpenerProps) {
  return (
    <div className="photo-open page-open" data-bare={house ? undefined : ""}>
      <div className="page-open__in">
        <div className="page-open__text" data-quiet="">
          <h1
            id={titleId}
            tabIndex={-1}
            data-page-title=""
            className="solid"
            style={{ fontFamily: F.display, color: onDark ? C.onDark : C.ink }}
          >
            <LineReveal text={title} />
          </h1>
          {lede ? (
            <div className="page-open__lede" style={{ fontFamily: F.sans, color: onDark ? C.onDark : "#33291f" }}>
              {lede}
            </div>
          ) : null}
          {children ? <div className="page-open__more">{children}</div> : null}
        </div>
        {house ? <HouseSlot house={house} hour={houseHour} yaw={yaw} early className="page-open__house" /> : null}
      </div>
    </div>
  );
}
