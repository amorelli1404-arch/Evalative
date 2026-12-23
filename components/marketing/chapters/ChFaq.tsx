"use client";

// components/marketing/chapters/ChFaq.tsx
//
// Chapter 06 "FAQ", at night: from 1024px the name stands on the left (sticky)
// beside the questions (HomeFaq.tsx). Its ground is the sky of the last page
// (closing/LastPage.tsx), which follows without a seam and carries the
// chapter's action (chapters.ts: ctaPlacement "end").

import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import HomeFaq from "../HomeFaq";
import "../faq.css";

export default function ChFaq() {
  return (
    <ChapterFrame id="faq">
      <div className="wrap night-in">
        <ChapterIntro id="faq" className="night-in__name" />
        <HomeFaq className="min-w-0" />
      </div>
    </ChapterFrame>
  );
}
