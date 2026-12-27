// components/marketing/closing/Questions.tsx
//
// The questions below the plans of chapter 04, at night: from 1024px the name
// stands on the left (sticky) beside the questions (HomeFaq.tsx). Its ground is
// the sky of the last page (LastPage.tsx), which follows without a seam.
//
// The id is an old chapter's: links to /#faq land here (data-flush: at its very
// edge, as a chapter does; ProgressRail.tsx scrollToChapter).

import PartIntro from "../chapters/PartIntro";
import HomeFaq from "../HomeFaq";
import "../faq.css";

export default function Questions() {
  return (
    <section id="faq" data-hour="midnight" data-theme="ink" data-flush="" aria-labelledby="faq-title" className="chapter mk-focus-dark">
      <div className="wrap night-in">
        <PartIntro id="faq" name="Questions" text="Press a question to read the answer." className="night-in__name" />
        <HomeFaq className="min-w-0" />
      </div>
    </section>
  );
}
