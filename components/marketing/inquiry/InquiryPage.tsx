// components/marketing/inquiry/InquiryPage.tsx
//
// The page around an inquiry form: a photo of the evening, on the left what it
// is about and what one gets, on the right one sheet of glass with the form.
// Phones read the same in one column.

import type { ReactNode } from "react";
import type { InquiryKind } from "../../../lib/inquiry";
import type { PhotoKey } from "../chapters/photos";
import EveningPage, { EveningSection } from "../page/EveningPage";
import InquiryForm from "./InquiryForm";
import "./inquiry.css";

export interface InquiryPageProps {
  kind: InquiryKind;
  photo: PhotoKey;
  title: string;
  lede: string;
  /** The price, as large letters. */
  price: string;
  priceNote: string;
  formTitle: string;
  /** What it includes, and what it is not. */
  children: ReactNode;
}

export default function InquiryPage({ kind, photo, title, lede, price, priceNote, formTitle, children }: InquiryPageProps) {
  return (
    <EveningPage hour="night">
      <EveningSection hour="night" photo={photo} labelledBy="page-title" className="ask">
        <div className="wrap ask__in">
          <div className="ask__head">
            <h1 id="page-title" tabIndex={-1} data-page-title="" className="title">
              {title}
            </h1>
            <p className="ask__price">
              <span className="figure">{price}</span>
              <span> {priceNote}</span>
            </p>
            <p className="lede">{lede}</p>
          </div>
          <section aria-labelledby="ask-form-title" className="glass ask__sheet">
            <h2 id="ask-form-title" className="title title--sm">
              {formTitle}
            </h2>
            <InquiryForm kind={kind} />
          </section>
          <div className="ask__more">{children}</div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}

/** A heading and a few plain lines under it. */
export function InquiryLines({ title, lines, children }: { title: string; lines: readonly string[]; children?: ReactNode }) {
  return (
    <section className="ask__lines">
      <h2>{title}</h2>
      <ul role="list">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {children}
    </section>
  );
}
