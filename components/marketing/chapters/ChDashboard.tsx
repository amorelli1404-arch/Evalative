"use client";

// components/marketing/chapters/ChDashboard.tsx
//
// Chapter 04 "See the dashboard": the product itself.
//
//   <section id="dashboard" data-chapter="04" data-hour="blue">
//     a dining room above Malibu at dusk, behind the whole chapter
//     opener: the name on the photo, and beside it (from 1024px) the promise
//     DashboardSample: one large sheet of glass over the photo, with three
//       pages of the sample dashboard and the way into it at its foot
//
// Look and veils: ../dashboard/dashboard.css. The chapter was called "verdict"
// until December 2026; old links to /#verdict still land here.

import DashboardSample from "../dashboard/DashboardSample";
import ChapterFrame from "./ChapterFrame";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterIntro from "./ChapterIntro";
import "../dashboard/dashboard.css";

export interface ChDashboardProps {
  onGetStarted: () => void;
}

export default function ChDashboard({ onGetStarted }: ChDashboardProps) {
  return (
    <ChapterFrame id="dashboard" backdrop={<ChapterBackdrop photo="living" />}>
      <span id="verdict" aria-hidden="true" className="block h-0" />
      <div className="board-view">
        <div className="wrap board-view__open">
          {/* Its button is at the foot of the sheet. */}
          <ChapterIntro id="dashboard" showCta={false} className="board-view__intro" />
        </div>
        <div className="wrap">
          <DashboardSample onGetStarted={onGetStarted} />
        </div>
      </div>
    </ChapterFrame>
  );
}
