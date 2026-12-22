// components/marketing/page/LegalDocument.tsx
//
// Privacy and terms: one long sheet, stapled at the top, with its contents
// beside it. The text belongs to the pages (app/privacy, app/terms).

import EveningPage, { EveningSection, PageOpener } from "./EveningPage";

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
      <EveningSection hour="night" photo="city" labelledBy="page-title">
        <PageOpener title={title} lede={<p>Last updated: {updated}</p>} />
        <div className="photo-body">
          <div className="page-wrap legal">
            <nav aria-label="Contents" className="legal__contents" data-quiet="">
              <ol>
                {sections.map((s) => (
                  <li key={s.heading}>
                    <a href={`#${slug(s.heading)}`} className="link-sweep">
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <article className="paper legal__sheet">
              {sections.map((s) => (
                <section key={s.heading} id={slug(s.heading)} aria-labelledby={`${slug(s.heading)}-title`}>
                  <h2 id={`${slug(s.heading)}-title`}>{s.heading}</h2>
                  {s.body.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </section>
              ))}
            </article>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
