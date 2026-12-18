"use client";

import { useState } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";
import SampleReportModal from "./SampleReportModal";
import VerdictCard, { type VerdictCardData } from "./VerdictCard";

interface SampleCard {
  imageUrl: string;
  imageAlt: string;
  card: VerdictCardData;
}

const SAMPLES: SampleCard[] = [
  {
    imageUrl: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=800&q=80",
    imageAlt: "A modern home at dusk",
    card: {
      title: "Kitchen renovation",
      subtitle: "Springfield, OH",
      verdictLabel: "Worth It Now",
      figureValue: "+$18,400",
      figureCaption: "value added by the project",
      confidence: 84,
    },
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=800&q=80",
    imageAlt: "A modern home with a swimming pool",
    card: {
      title: "Holiday let vs. long-term rent",
      subtitle: "Austin, TX",
      verdictLabel: "Rent It Out",
      figureValue: "+$41,200",
      figureCaption: "vs. selling now",
      confidence: 79,
    },
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=800&q=80",
    imageAlt: "A family home at golden hour",
    card: {
      title: "Buy vs. rent",
      subtitle: "Denver, CO",
      verdictLabel: "Buying Favored",
      figureValue: "$212/mo",
      figureCaption: "cheaper than renting",
      confidence: 88,
    },
  },
];

export default function SampleEvaluations({ onExploreAll }: { onExploreAll: () => void }) {
  const [sampleReportOpen, setSampleReportOpen] = useState(false);

  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.navy }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20">
        <Reveal className="flex items-end justify-between mb-12 flex-wrap gap-4">
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "32px", color: "#FFFFFF" }}>
            Example verdicts
          </h2>
          <button
            onClick={onExploreAll}
            className="text-sm underline underline-offset-2"
            style={{ fontFamily: MARKETING_FONT.sans, color: "rgba(255,255,255,0.75)" }}
          >
            Try it yourself →
          </button>
        </Reveal>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {SAMPLES.map((sample, i) => (
            <Reveal key={sample.card.subtitle} delayMs={i * 110}>
              <div className="relative">
                <div className="relative w-full overflow-hidden" style={{ aspectRatio: "4 / 3", borderRadius: 2 }}>
                  <img
                    src={sample.imageUrl}
                    alt={sample.imageAlt}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="relative -mt-14 px-4">
                  <VerdictCard data={sample.card} compact />
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="flex justify-center mt-12">
          <button
            onClick={() => setSampleReportOpen(true)}
            className="px-6 py-3 text-sm font-semibold transition-colors duration-150"
            style={{ fontFamily: MARKETING_FONT.sans, color: "#FFFFFF", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 2 }}
          >
            View full sample report
          </button>
        </div>

        <SampleReportModal open={sampleReportOpen} onClose={() => setSampleReportOpen(false)} />
      </div>
    </section>
  );
}
