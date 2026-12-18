"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Button, Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/NearbyMatchFeature.tsx
 *
 * "Nearby Match", a planned Max feature. No listings source is connected
 * yet, so the section is labelled "Coming soon" and describes intent
 * only. The visual is an illustrative mock, not live listings.
 */
const FEATURES = [
  "Homes and apartments near you that fit your budget and criteria",
  "Your property compared with similar nearby listings",
  "A short note when a strong match appears in your area",
];

const MOCK = [
  { label: "3 bd · 2 ba · 1,640 sq ft", d: "0.4 mi", fit: 92 },
  { label: "3 bd · 2 ba · 1,710 sq ft", d: "0.9 mi", fit: 87 },
  { label: "4 bd · 2 ba · 1,880 sq ft", d: "1.3 mi", fit: 74 },
];

export default function NearbyMatchFeature({ onSeePricing }: { onSeePricing: () => void }) {
  return (
    <section id="nearby-match" aria-labelledby="nearby-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2 lg:gap-20 lg:px-12">
        <Reveal>
          <div className="flex flex-wrap items-center gap-3">
            <Eyebrow>Nearby Match · Max</Eyebrow>
            <StatusTag tone="soon" />
          </div>
          <SectionTitle id="nearby-title" className="mt-5">
            See what else is out there before you decide.
          </SectionTitle>
          <Lede className="mt-5 max-w-[500px]">
            A sell, rent or buy decision shouldn&apos;t be made in a vacuum. Nearby Match is planned for Max: it will show the
            homes around you that fit what you&apos;re actually looking for.
          </Lede>
          <ul className="mt-8">
            {FEATURES.map((f) => (
              <li key={f} className="grid grid-cols-[20px_1fr] gap-3 py-3" style={{ borderTop: `1px solid ${C.hairlineOnLight}`, fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, color: C.ink }}>
                <span aria-hidden="true" style={{ color: C.goldText, fontFamily: F.mono }}>+</span>
                {f}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <Button variant="outlineLight" onClick={onSeePricing}>
              See the Max plan
            </Button>
          </div>
        </Reveal>

        <Reveal delayMs={120}>
          <figure aria-label="Illustration of the planned Nearby Match panel" style={{ backgroundColor: C.ivory, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2, padding: "28px" }}>
            <div className="flex items-center justify-between gap-3">
              <span style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>Matches near your home</span>
              <StatusTag tone="soon">Preview</StatusTag>
            </div>
            <div className="relative mt-6 overflow-hidden" style={{ aspectRatio: "16 / 9", borderRadius: 2, backgroundColor: "#EFEBE1" }}>
              <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <g stroke="#DCD6C8" strokeWidth="1" fill="none">
                  <path d="M0 40h320M0 95h320M0 150h320M60 0v180M150 0v180M250 0v180" />
                  <path d="M0 120 C80 100 120 60 320 70" strokeWidth="6" stroke="#E6E1D4" />
                </g>
                <circle cx="150" cy="95" r="34" fill="rgba(212,175,55,0.12)" stroke="rgba(139,107,18,0.35)" strokeDasharray="3 4" />
                <circle cx="150" cy="95" r="6" fill="#1A1A1A" />
                <circle cx="172" cy="82" r="5" fill="#D4AF37" />
                <circle cx="118" cy="118" r="5" fill="#D4AF37" />
                <circle cx="205" cy="128" r="5" fill="#D4AF37" opacity="0.6" />
              </svg>
            </div>
            <ul className="mt-5">
              {MOCK.map((m) => (
                <li key={m.label} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
                  <span style={{ fontFamily: F.sans, fontSize: "14px", color: C.ink }}>{m.label}</span>
                  <span style={{ fontFamily: F.mono, fontSize: "12px", color: C.inkMuted }}>{m.d}</span>
                  <span style={{ fontFamily: F.mono, fontSize: "12px", color: C.goldText }}>{m.fit}% fit</span>
                </li>
              ))}
            </ul>
            <figcaption className="mt-3 text-[12px]" style={{ fontFamily: F.sans, color: C.inkMuted }}>
              Illustration of the planned feature. Not live listings.
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}
