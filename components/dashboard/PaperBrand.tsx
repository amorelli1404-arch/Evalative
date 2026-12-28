"use client";

/**
 * components/dashboard/PaperBrand.tsx
 *
 * The top line of every report: whose it is, and its date. An agency's own
 * logo (or its name) and color for somebody who works in one, and otherwise
 * the mark the report always had. The color only draws the line, so no text depends on
 * it being readable. It comes from a context of its own, so the page a client
 * opens by a private link shows it without loading the sign-in.
 */

import { createContext, useContext, type ReactNode } from "react";

export interface PaperAgency {
  agency_name: string;
  logo?: string | null;
  brand_color?: string | null;
}
export const PaperAgencyContext = createContext<PaperAgency | null>(null);

const LOGO_BOX = { maxHeight: 44, maxWidth: 220 } as const;

export default function PaperBrand({ mark, date }: { mark: ReactNode; date: string }) {
  const agency = useContext(PaperAgencyContext);
  const color = agency?.brand_color;
  return (
    <div className="rp-brand" style={{ alignItems: "flex-end", ...(color ? { borderBottom: `3pt solid ${color}` } : {}) }}>
      {agency?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data address; next/image is lazy and would be missing from a printed report
        <img src={agency.logo} alt={agency.agency_name} style={{ ...LOGO_BOX, width: "auto", height: "auto", objectFit: "contain" }} />
      ) : <span>{agency?.agency_name ?? mark}</span>}
      <span>{date}</span>
    </div>
  );
}
