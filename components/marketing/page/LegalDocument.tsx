// components/marketing/page/LegalDocument.tsx
//
// Privacy and terms: the title over the city at night, then the text on the
// dark ground in one reading column, with its contents beside it. The text
// belongs to the pages (app/privacy, app/terms).

import LineReveal from "../motion/LineReveal";
import EveningPage, { EveningSection } from "./EveningPage";
import LegalContents from "./LegalContents";

export interface LegalSection {
  heading: string;
  body: string[];
}

const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function LegalDocument({ title, updated, sections }: { title: string; updated: string; sections: LegalSection[] }) {
  return (
    <EveningPage hour="night">
      <EveningSection hour="night" photo="city" labelledBy="page-title" className="legal-open">
        <div className="wrap legal-open__in">
          <h1 id="page-title" tabIndex={-1} data-page-title="" className="title">
            <LineReveal text={title} start="top bottom" />
          </h1>
          <p className="lede">Last updated: {updated}</p>
        </div>
      </EveningSection>
      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark legal">
        <div className="wrap legal__in">
          <LegalContents items={sections.map((s) => ({ id: slug(s.heading), heading: s.heading }))} />
          <article className="legal__text">
            {sections.map((s) => (
              <section key={s.heading} id={slug(s.heading)} aria-labelledby={`${slug(s.heading)}-title`}>
                <h2 id={`${slug(s.heading)}-title`} className="title title--sm">
                  {s.heading}
                </h2>
                {s.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </div>
    </EveningPage>
  );
}
