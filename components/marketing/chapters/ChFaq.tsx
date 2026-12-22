"use client";

// components/marketing/chapters/ChFaq.tsx
//
// Chapter 07 "FAQ": the night ends here.
//
//   ChapterFrame #faq
//     .daybreak      the sky from the last chapter's dark ground to the first rose
//     .morning       the rest of that sky. From 1024px the name stands on the
//                    left (sticky) beside the questions (HomeFaq.tsx)
//     ClosingScene   Los Angeles at first light, the name in its sky, and the
//                    chapter's action (chapters.ts: ctaPlacement "end")
//
// .daybreak carries the class and the hour of a dark chapter: the header takes
// its light version only when the light sky has come under it
// (Header.tsx useHourUnderBar).

import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import ClosingScene from "../closing/ClosingScene";
import HomeFaq from "../HomeFaq";
import "../dawn.css";

export default function ChFaq({ onTrySample }: { onTrySample: () => void }) {
  return (
    <ChapterFrame id="faq">
      <div aria-hidden="true" className="chapter daybreak" data-hour="late" />
      <div className="morning">
        <div className="wrap morning__in">
          <ChapterIntro id="faq" className="morning__name" />
          <HomeFaq className="min-w-0" />
        </div>
      </div>
      <ClosingScene cta={getChapter("faq").cta} onTrySample={onTrySample} />
    </ChapterFrame>
  );
}
