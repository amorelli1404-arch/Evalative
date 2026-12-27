"use client";

// components/marketing/chapters/ChDashboard.tsx
//
// Chapter "See the dashboard": the product itself.
//
//   ChapterFrame #dashboard
//     a dining room above Malibu at dusk, behind the whole chapter
//     opener: the name on the photo, and beside it (from 1024px) the promise
//     DashboardSample: one large sheet of glass over the photo, with three
//       pages of the sample dashboard and the way into it at its foot
//
// Look and veils: ../dashboard/dashboard.css.

import DashboardSample from "../dashboard/DashboardSample";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import "../dashboard/dashboard.css";

export default function ChDashboard() {
  return (
    <ChapterFrame id="dashboard" backdrop={<ChapterBackdrop photo="living" />}>
      <div className="board-view">
        <div className="wrap board-view__open">
          {/* The button is at the foot of the sheet. */}
          <ChapterIntro id="dashboard" className="board-view__intro" />
        </div>
        <div className="wrap">
          <DashboardSample />
        </div>
      </div>
    </ChapterFrame>
  );
}
