"use client";

/**
 * components/dashboard/home/LeadHero.tsx
 *
 * The home the user put first (or the one that is open) as a photograph with
 * its name and the ways in. The photo is the user's own; until there is one,
 * an illustrative one stands in and says that it is not this home.
 */

import type { ReactNode } from "react";
import { describeHome } from "../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import type { OpenRecord } from "../PropertyCards";
import { StatusDot } from "../states";
import { COLORS, TYPE, alpha } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import PhotoButton from "../workspace/PhotoButton";
import { RECORD_STATUS_COLOR } from "../workspace/recordStatus";
import { usePropertyPhoto } from "../workspace/usePropertyPhoto";

const STAND_IN = { src: "/workspace/lake-house.webp", width: 1800, height: 1050 } as const;
const SCRIM = `linear-gradient(to top, ${alpha(COLORS.canvas, 0.92)} 0%, ${alpha(COLORS.canvas, 0.8)} 26%, ${alpha(COLORS.canvas, 0.45)} 46%, ${alpha(COLORS.canvas, 0)} 72%)`;
const CHIP = { ...TYPE.caption, color: COLORS.ink, backgroundColor: alpha(COLORS.canvas, 0.82), borderRadius: "var(--ws-radius)" } as const;

function Frame({ photoUrl, alt, corner, children }: { photoUrl: string | null; alt: string; corner?: ReactNode; children: ReactNode }) {
  return (
    <div className="ws-lead relative isolate overflow-hidden h-full min-h-[380px] lg:min-h-[420px] flex flex-col justify-end p-6 md:p-8 ws-panel" style={{ backgroundColor: COLORS.raised }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a file in this browser, or one small local photo */}
      <img key={photoUrl ?? "stand-in"} src={photoUrl ?? STAND_IN.src} alt={alt} width={STAND_IN.width} height={STAND_IN.height} className={`${photoUrl ? "" : "ws-stand-in"} ws-hero-photo absolute inset-0 -z-20 w-full h-full object-cover`} />
      <span aria-hidden="true" className="ws-lead-scrim absolute inset-0 -z-10" style={{ backgroundImage: SCRIM }} />
      {corner}
      {children}
    </div>
  );
}

interface LeadHeroProps {
  record: PropertyRecord;
  /** It is the only one, so there is nothing for it to come before. */
  isOnly: boolean;
  onOpen: OpenRecord;
  onManage: () => void;
}

export default function LeadHero({ record, isOnly, onOpen, onManage }: LeadHeroProps) {
  const photo = usePropertyPhoto(record.id);
  const detail = describeHome(record);
  const needsFigures = record.value === null || record.monthlyRent === null;
  return (
    <section aria-labelledby="primary-property-title" className="h-full">
      <Frame
        photoUrl={photo.url}
        alt={photo.url ? `Your photo of ${record.title}` : ""}
        corner={
          <div className="no-print absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 h-8" style={CHIP}>
              <StatusDot color={RECORD_STATUS_COLOR[record.status]} />{record.statusLabel}{record.isActive && ", open now"}
            </span>
            <span className="flex flex-wrap items-center justify-end gap-2">
              {!photo.url && <span className="inline-flex items-center px-3 h-8" style={CHIP}>Illustrative photo, not this home</span>}
              <PhotoButton photo={photo} title={record.title} />
            </span>
          </div>
        }
      >
        <h3 id="primary-property-title" className="mt-16 break-words" style={{ ...TYPE.homeName, color: COLORS.ink }}>{record.title}</h3>
        <p className="mt-1.5" style={{ ...TYPE.body, color: COLORS.ink }}>{[record.locality || "No location recorded", detail].filter(Boolean).join(" · ")}</p>
        <div className="no-print mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <PrimaryButton onClick={() => onOpen(record, "overview")}>Open the analysis</PrimaryButton>
          {record.status === "own"
            ? <TextAction onClick={() => onOpen(record, "financial")}>{needsFigures ? "Add your figures" : "Change your figures"}</TextAction>
            : <TextAction onClick={() => onOpen(record, "valuation")}>See the valuation</TextAction>}
          {isOnly && <TextAction onClick={onManage}>Manage properties</TextAction>}
        </div>
      </Frame>
    </section>
  );
}

/** The same place before there is a home to show. */
export function EmptyHero() {
  return (
    <Frame photoUrl={null} alt="" corner={<span className="no-print absolute right-4 top-4 inline-flex items-center px-3 h-8" style={CHIP}>Illustrative photo</span>}>
      <p className="mt-16" style={{ ...TYPE.homeName, color: COLORS.ink }}>Your first property goes here</p>
      <p className="mt-1.5 max-w-md" style={{ ...TYPE.body, color: COLORS.ink }}>Its photo, value, equity and cash flow, once you add it below.</p>
    </Frame>
  );
}
