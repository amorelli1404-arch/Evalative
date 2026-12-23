"use client";

// components/marketing/dashboard/DashboardSample.tsx
//
// The sheet of chapter 04 "See the dashboard" (chapters/ChDashboard.tsx has the
// photo and the opener): three pages of the real sample dashboard, one at a
// time, each with the question it answers.
//
// - Three tabs. All three pictures are in the page. The first one loads when one
//   gets near; the other two follow it, so no tab opens on an empty frame.
//   Without JS the three pages follow one another.
// - The picture and the gold button open that very page of the dashboard.
// - One entrance (dashboard.css): the sheet rises. Reduced motion or no JS: there.

import { useCallback, useEffect, useRef, useState } from "react";
import DashboardLink from "../DashboardLink";
import { useSeen } from "../cards/useSeen";
import { useMeasuredAgain } from "../motion/useMeasuredAgain";
import { StatusTag, buttonProps } from "../ui";
import Tabs from "./Tabs";
import { dashboardHref, type DashboardViewId } from "./links";
import { DASHBOARD_VIEWS, PICTURE_SIZES, pictureSrc, type DashboardView } from "./views";

const TABS = DASHBOARD_VIEWS.map(({ id, tab }) => ({ id, label: tab }));

interface PictureProps {
  view: DashboardViewId;
  /** The first picture has arrived: fetch this one now, not when its tab is opened. */
  ready: boolean;
  onReady: () => void;
}

function Picture({ view, ready, onReady }: PictureProps) {
  const sources = PICTURE_SIZES.filter((size) => size.media);
  const phone = PICTURE_SIZES[PICTURE_SIZES.length - 1];
  const image = useRef<HTMLImageElement>(null);
  // It may have arrived before React did, and then no load event follows.
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth > 0) onReady();
  }, [onReady]);
  return (
    <picture>
      {sources.map((size) => (
        <source key={size.name} media={size.media ?? undefined} srcSet={pictureSrc(view, size.name)} width={size.width} height={size.height} />
      ))}
      {/* Made in its three sizes beforehand (scripts/build-dashboard-pictures.mjs). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={image} src={pictureSrc(view, phone.name)} alt="" width={phone.width} height={phone.height} loading={ready ? "eager" : "lazy"} decoding="async" onLoad={onReady} />
    </picture>
  );
}

function Page({ view, open, ...picture }: { view: DashboardView; open: boolean } & Omit<PictureProps, "view">) {
  return (
    <div className="board-page" hidden={!open}>
      <h3 className="title title--sm">{view.title}</h3>
      <p>{view.text}</p>
      <DashboardLink href={dashboardHref(view.id)} className="board-page__picture" aria-label={`Open this page of the sample dashboard: ${view.title}`}>
        <Picture view={view.id} {...picture} />
      </DashboardLink>
    </div>
  );
}

export interface DashboardSampleProps {
  /** "See a sample answer": scroll to the demo (chapter 03). */
  onGetStarted: () => void;
}

export default function DashboardSample({ onGetStarted }: DashboardSampleProps) {
  const [picked, setPicked] = useState<DashboardViewId>(DASHBOARD_VIEWS[0].id);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const sheetRef = useRef<HTMLDivElement>(null);
  useSeen(sheetRef, 0.05); // it rises as soon as its edge is in view
  useMeasuredAgain(sheetRef); // the three texts are not equally long
  const gold = buttonProps("gold");

  return (
    <div ref={sheetRef} className="board-sheet glass">
      <div className="board-sheet__head">
        <Tabs label="Pages of the dashboard" items={TABS} active={picked} onSelect={setPicked} idPrefix="board-tab-" panelId="board-panel" />
        <StatusTag tone="sample" onDark>
          Sample home
        </StatusTag>
      </div>

      <div id="board-panel" role="tabpanel" aria-labelledby={`board-tab-${picked}`} className="board-sheet__panel">
        {DASHBOARD_VIEWS.map((view) => (
          <Page key={view.id} view={view} open={view.id === picked} ready={ready} onReady={onReady} />
        ))}
      </div>

      <div className="board-sheet__foot">
        <p>
          <span>Works with your own numbers too.</span> <span>An estimate, not an appraisal or financial advice.</span>
        </p>
        <div>
          <button type="button" className="text-link" onClick={onGetStarted}>
            See a sample answer
          </button>
          <DashboardLink href={dashboardHref(picked)} className={gold.className} style={gold.style}>
            <span>Open the sample dashboard</span>
          </DashboardLink>
        </div>
      </div>
    </div>
  );
}
