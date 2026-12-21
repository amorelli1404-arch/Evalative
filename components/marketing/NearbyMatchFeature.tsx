import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { buttonProps, StatusTag } from "./ui";

/**
 * components/marketing/NearbyMatchFeature.tsx
 *
 * "Nearby Match", a planned Max feature (build-spec D8: kept).
 *
 * - `compact`: the small "Coming next" card that PricingSection renders
 *   under the Max card in chapter 07 (title, one line, the `soon` tag).
 *   No figures, no illustration.
 * - default: the full spotlight with an illustrated map. The Roadmap
 *   section that rendered it is gone; it is kept for a possible feature page.
 *
 * No listings source is connected, so nothing here describes a working
 * feature. The map and the match list are an illustration only; the
 * figure caption says so right next to the "% fit" figures, and those
 * figures must never be presented as real listings or real scores.
 */
const MOCK = [
  { label: "3 bd · 2 ba · 1,640 sq ft", d: "0.4 mi", fit: 92 },
  { label: "3 bd · 2 ba · 1,710 sq ft", d: "0.9 mi", fit: 87 },
  { label: "4 bd · 2 ba · 1,880 sq ft", d: "1.3 mi", fit: 74 },
];

const MONO_LABEL = {
  fontFamily: F.mono,
  fontSize: "12px",
  fontWeight: 500,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  lineHeight: 1.4,
} as const;

export function NearbyMatchSpotlight({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <article
        id="nearby-match"
        aria-labelledby="nearby-title"
        className={`p-6 sm:p-8 ${className}`}
        style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2 }}
      >
        <p style={{ ...MONO_LABEL, color: C.goldText }}>Max plan</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 id="nearby-title" style={{ fontFamily: F.display, fontWeight: 600, fontSize: "22px", lineHeight: 1.2, color: C.ink }}>
            Nearby Match
          </h3>
          <StatusTag tone="soon" />
        </div>
        <p className="mt-3" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted, textWrap: "pretty" }}>
          Will set your verdict next to comparable homes around you, once a listings source is connected.
        </p>
      </article>
    );
  }

  return (
    <article
      id="nearby-match"
      aria-labelledby="nearby-title"
      className={`grid items-center gap-10 p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:p-12 ${className}`}
      style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2 }}
    >
      <div>
        <p style={{ ...MONO_LABEL, color: C.goldText }}>Max plan</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h3
            id="nearby-title"
            style={{ fontFamily: F.display, fontWeight: 600, fontSize: "clamp(1.5rem, 1.25rem + 0.9vw, 2rem)", lineHeight: 1.15, color: C.ink }}
          >
            Nearby Match
          </h3>
          <StatusTag tone="soon" />
        </div>
        <p className="mt-5 max-w-[52ch]" style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: C.inkMuted, textWrap: "pretty" }}>
          A sell, rent or buy decision shouldn&apos;t be made in a vacuum. Nearby Match will set your verdict next to comparable
          homes around you, once a listings source is connected.
        </p>
        <div className="mt-8">
          <a href="#pricing" {...buttonProps("outlineLight")}>
            Compare the plans
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>

      <figure style={{ backgroundColor: C.ivory, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2, padding: "24px" }}>
        <figcaption style={{ ...MONO_LABEL, color: C.inkMuted }}>Illustration of a planned feature. Not live listings.</figcaption>
        <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>
          Matches near a home (illustration)
        </p>
        <div className="relative mt-4 overflow-hidden" style={{ aspectRatio: "16 / 9", borderRadius: 2, backgroundColor: "#EFEBE1" }}>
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
        <ul className="mt-4" aria-label="Illustrative matches, not real listings">
          {MOCK.map((m) => (
            <li
              key={m.label}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3"
              style={{ borderTop: `1px solid ${C.hairlineOnLight}`, fontVariantNumeric: "tabular-nums" }}
            >
              <span style={{ fontFamily: F.sans, fontSize: "14px", color: C.ink }}>{m.label}</span>
              <span style={{ fontFamily: F.mono, fontSize: "12px", color: C.inkMuted }}>{m.d}</span>
              <span style={{ fontFamily: F.mono, fontSize: "12px", color: C.goldText }}>{m.fit}% fit</span>
            </li>
          ))}
        </ul>
      </figure>
    </article>
  );
}

export default NearbyMatchSpotlight;
