// components/marketing/LegalDocument.tsx
//
// Privacy and terms: the contents beside one reading column. The text belongs
// to the pages (app/privacy, app/terms).

import LegalContents from "./LegalContents";
import SitePage, { PageHead } from "./SitePage";

export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDocumentProps {
  title: string;
  updated: string;
  sections: LegalSection[];
}

const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function LegalDocument({ title, updated, sections }: LegalDocumentProps) {
  return (
    <SitePage>
      <PageHead title={title}>
        <p className="lede">Last updated: {updated}</p>
      </PageHead>
      <div className="section section--tight">
        <div className="wrap legal">
          <LegalContents items={sections.map(({ heading }) => ({ id: slug(heading), heading }))} />
          <article className="prose">
            {sections.map(({ heading, body }) => (
              <section key={heading} id={slug(heading)} aria-labelledby={`${slug(heading)}-title`}>
                <h2 id={`${slug(heading)}-title`}>{heading}</h2>
                {body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </div>
    </SitePage>
  );
}
