// components/marketing/inquiry/InquiryPage.tsx
//
// The page around an inquiry form (/contact-sales, /property-report): what it
// is about and what one gets, and the form beside it.

import type { ReactNode } from "react";
import type { InquiryKind } from "../../../lib/inquiry";
import SitePage, { PageHead } from "../SitePage";
import InquiryForm from "./InquiryForm";

export interface InquiryPageProps {
  kind: InquiryKind;
  title: string;
  lede: string;
  price: string;
  priceNote: string;
  formTitle: string;
  /** What it includes, and what it is not. */
  children: ReactNode;
}

export default function InquiryPage({ kind, title, lede, price, priceNote, formTitle, children }: InquiryPageProps) {
  return (
    <SitePage>
      <PageHead title={title}>
        <p className="lede">{lede}</p>
        <p className="plan__price">
          <strong>{price}</strong> {priceNote}
        </p>
      </PageHead>
      <div className="section section--tight">
        <div className="wrap ask-page">
          <div className="ask-page__about">{children}</div>
          <section aria-labelledby="ask-form-title" className="panel">
            <h2 id="ask-form-title">{formTitle}</h2>
            <InquiryForm kind={kind} />
          </section>
        </div>
      </div>
    </SitePage>
  );
}

export interface InquiryLinesProps {
  title: string;
  lines: readonly string[];
  children?: ReactNode;
}

/** A heading and a few plain lines under it. */
export function InquiryLines({ title, lines, children }: InquiryLinesProps) {
  return (
    <section>
      <h2>{title}</h2>
      <ul className="plain-list">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {children}
    </section>
  );
}
