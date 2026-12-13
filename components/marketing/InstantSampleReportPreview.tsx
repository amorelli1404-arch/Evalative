"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import SampleReportModal from "./SampleReportModal";
import VerdictCard, { type VerdictCardData } from "./VerdictCard";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { useScrollParallax } from "./useScrollParallax";

const PARALLAX_AMPLITUDE_PX = 18;

type ScenarioId = "buying" | "selling" | "renovating" | "holiday_let";

// Same licensed photos already used in Hero.tsx/about/page.tsx -- reused
// here so switching scenarios crossfades to a photo that already reads as
// "this scenario" elsewhere on the site, instead of fetching new ones.
const SCENARIO_PHOTOS: Record<ScenarioId, { url: string; alt: string }> = {
  // Photo credit: Bailey Anselme (@pbanselme) on Unsplash
  buying: { url: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=1600&q=80", alt: "A family home at golden hour" },
  // Photo credit: John Fornander (@johnfo) on Unsplash
  selling: { url: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1600&q=80", alt: "A modern home with a swimming pool" },
  // Photo credit: Michael Brown (@vettexan) on Unsplash
  renovating: { url: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=1600&q=80", alt: "A modern home at dusk" },
  // Same photo as Destinations.tsx's "Austin, TX" tile -- reused rather than fetching a new one
  holiday_let: { url: "https://images.unsplash.com/photo-1611005813863-6c1bc3d3908b?auto=format&fit=crop&w=1600&q=80", alt: "Downtown Austin, TX skyline" },
};

interface ScenarioReport {
  id: ScenarioId;
  tabLabel: string;
  card: VerdictCardData;
}

const SCENARIOS: ScenarioReport[] = [
  {
    id: "buying",
    tabLabel: "Buying",
    card: {
      title: "Property evaluation",
      subtitle: "Denver, CO — sample address",
      verdictLabel: "Buying Favored",
      figureValue: "+$18,900",
      figureCaption: "projected equity over 3 years",
      secondaryLine: "$212/mo cheaper than renting",
      confidence: 88,
      bullets: [
        "Local mortgage rates have eased 0.4 points this quarter.",
        "Rent-to-price ratio in this ZIP currently favors buying.",
        "Breakeven on closing costs lands at 3.2 years — within a typical stay.",
      ],
    },
  },
  {
    id: "selling",
    tabLabel: "Selling",
    card: {
      title: "Property evaluation",
      subtitle: "Austin, TX — sample address",
      verdictLabel: "Rent It Out",
      figureValue: "+$41,200",
      figureCaption: "projected value vs. selling now over 3 years",
      secondaryLine: "+$340/mo cash flow as a rental",
      confidence: 79,
      bullets: [
        "Local rents are up 6% year-over-year.",
        "Agent fees and closing costs would consume roughly 7% of your equity.",
        "Rental income plus appreciation outpaces reinvested sale proceeds.",
      ],
    },
  },
  {
    id: "renovating",
    tabLabel: "Renovating",
    card: {
      title: "Property evaluation",
      subtitle: "Springfield, OH — sample address",
      verdictLabel: "Kitchen Renovation Worth It",
      figureValue: "+$18,400",
      figureCaption: "value added by the project",
      secondaryLine: "11 months to recoup cost",
      confidence: 84,
      bullets: [
        "Your local market is appreciating faster than the national average.",
        "Material costs for this project type are trending down.",
        "Comparable recent remodels recouped 96%+ of project cost nearby.",
      ],
    },
  },
  {
    id: "holiday_let",
    tabLabel: "Holiday Let",
    card: {
      title: "Property evaluation",
      subtitle: "Austin, TX — sample address",
      verdictLabel: "Holiday Let Wins",
      figureValue: "+$6,900",
      figureCaption: "extra net income per year vs. long-term rent",
      secondaryLine: "68% occupancy at an average nightly rate",
      confidence: 81,
      bullets: [
        "Short-term rentals nearby average 68% occupancy at a strong nightly rate.",
        "Cleaning, platform fees, and management run about 35% of gross income.",
        "Check local short-term-rental permit rules before listing.",
      ],
    },
  },
];

export default function InstantSampleReportPreview({ onGetStarted }: { onGetStarted: () => void }) {
  const [activeId, setActiveId] = useState<ScenarioId>("buying");
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sectionRef = useRef<HTMLElement | null>(null);
  const photoLayerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  useScrollParallax(sectionRef, photoLayerRef, PARALLAX_AMPLITUDE_PX, !prefersReducedMotion);

  const active = SCENARIOS.find((s) => s.id === activeId)!;

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number;
    if (e.key === "ArrowDown") nextIndex = (index + 1) % SCENARIOS.length;
    else if (e.key === "ArrowUp") nextIndex = (index - 1 + SCENARIOS.length) % SCENARIOS.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = SCENARIOS.length - 1;
    else return;
    e.preventDefault();
    setActiveId(SCENARIOS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section ref={sectionRef} className="w-full" style={{ backgroundColor: MARKETING_COLORS.navy }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20 grid lg:grid-cols-2 gap-12 items-start">
        <div>
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "40px", lineHeight: 1.1, color: "#FFFFFF" }}>
            Pick a decision.
            <br />
            See the verdict.
          </h2>
          <p className="mt-4 mb-10 max-w-sm" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "15px", color: "rgba(255,255,255,0.6)" }}>
            Four common decisions, each reduced to one answer and the evidence behind it.
          </p>

          <div role="tablist" aria-label="Choose a scenario" className="flex flex-col gap-3">
            {SCENARIOS.map((s, i) => {
              const isActive = activeId === s.id;
              return (
                <button
                  key={s.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  id={`scenario-tab-${s.id}`}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls="scenario-panel"
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveId(s.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, i)}
                  className="text-left transition-all duration-200"
                  style={{
                    fontFamily: MARKETING_FONT.sans,
                    fontWeight: 700,
                    fontSize: "26px",
                    color: isActive ? "#FFFFFF" : "rgba(255,255,255,0.35)",
                    borderLeft: isActive ? `3px solid ${MARKETING_COLORS.gold}` : "3px solid transparent",
                    paddingLeft: "16px",
                  }}
                >
                  {s.tabLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative">
          <div className="relative h-[320px] sm:h-[420px] overflow-hidden" style={{ borderRadius: 2 }}>
            <div ref={photoLayerRef} className="absolute left-0 right-0" style={{ top: -PARALLAX_AMPLITUDE_PX, bottom: -PARALLAX_AMPLITUDE_PX }}>
              {SCENARIOS.map((s) => (
                <img
                  key={s.id}
                  src={SCENARIO_PHOTOS[s.id].url}
                  alt={SCENARIO_PHOTOS[s.id].alt}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ opacity: activeId === s.id ? 1 : 0, transition: "opacity 900ms var(--ease-editorial)" }}
                />
              ))}
            </div>
          </div>

          <div
            id="scenario-panel"
            role="tabpanel"
            aria-labelledby={`scenario-tab-${activeId}`}
            tabIndex={0}
            className="relative lg:absolute lg:top-16 lg:right-0 w-full lg:w-[380px] -mt-16 lg:mt-0 px-4 lg:px-0"
          >
            <VerdictCard data={active.card} />
            <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center gap-4" style={{ backgroundColor: MARKETING_COLORS.cardIvory, padding: "16px 28px", borderRadius: 2 }}>
              <button
                onClick={onGetStarted}
                className="px-6 py-2.5 text-sm font-semibold transition-colors duration-150"
                style={{ fontFamily: MARKETING_FONT.sans, backgroundColor: MARKETING_COLORS.navy, color: MARKETING_COLORS.cardIvory, borderRadius: 2 }}
              >
                Get your property report
              </button>
              <button
                onClick={() => setPdfModalOpen(true)}
                className="text-xs underline underline-offset-2"
                style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}
              >
                View as downloadable PDF report
              </button>
            </div>
          </div>
        </div>
      </div>

      <SampleReportModal open={pdfModalOpen} onClose={() => setPdfModalOpen(false)} initialTab="deep_dive" />
    </section>
  );
}
