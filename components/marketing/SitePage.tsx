// components/marketing/SitePage.tsx
//
// The frame of every public page: the skip link, the header, the page and the
// footer. All of its styles are in site.css.

import type { ReactNode } from "react";
import Footer from "./Footer";
import Header from "./Header";
import "./site.css";

export default function SitePage({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </div>
  );
}

export interface PageHeadProps {
  title: string;
  children?: ReactNode;
}

/** The title of a page and a sentence or two under it. */
export function PageHead({ title, children }: PageHeadProps) {
  return (
    <div className="page-head">
      <div className="wrap">
        <h1 id="page-title">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export interface SectionProps {
  id: string;
  title: string;
  lede?: ReactNode;
  /** White instead of the page's light gray. */
  isRaised?: boolean;
  className?: string;
  children: ReactNode;
}

export function Section({ id, title, lede, isRaised = false, className = "", children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`section ${className}`} data-raised={isRaised || undefined}>
      <div className="wrap">
        <div className="section__head">
          <h2 id={`${id}-title`}>{title}</h2>
          {lede ? <p className="lede">{lede}</p> : null}
        </div>
        {children}
      </div>
    </section>
  );
}
