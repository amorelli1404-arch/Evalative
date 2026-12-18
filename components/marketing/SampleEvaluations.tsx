"use client";

import { useState } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import VerdictCard, { type VerdictCardData } from "./VerdictCard";
import SampleReportModal from "./SampleReportModal";
import { Button, Eyebrow, SectionTitle } from "./ui";

interface SampleCard {
  imageUrl: string;
  imageAlt: string;
  card: VerdictCardData;
}

// Photos: Unsplash License. Credits: Michael Brown (@vettexan), John
// Fornander (@johnfo), Bailey Anselme (@pbanselme). Figures are samples.
const SAMPLES: SampleCard[] = [
  {
    imageUrl: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=900&q=75",
    imageAlt: "A modern home at dusk",
    card: {
      title: "Kitchen renovation",
      subtitle: "Springfield, OH · sample",
      verdictLabel: "Worth it now",
      figureValue: "+$18,400",
      figureCaption: "value added, net of cost",
      confidence: 84,
    },
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=900&q=75",
    imageAlt: "A modern home with a swimming pool",
    card: {
      title: "Rental strategy",
      subtitle: "Austin, TX · sample",
      verdictLabel: "Long-term rental",
      figureValue: "+$6,900",
      figureCaption: "more net income per year",
      confidence: 79,
    },
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=900&q=75",
    imageAlt: "A family home at golden hour",
    card: {
      title: "Rent or buy",
      subtitle: "Denver, CO · sample",
      verdictLabel: "Buying favored",
      figureValue: "$212/mo",
      figureCaption: "less than renting",
      confidence: 88,
    },
  },
];

export default function SampleEvaluations({ onExploreAll }: { onExploreAll: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <section id="examples" aria-labelledby="examples-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>Example verdicts</Eyebrow>
            <SectionTitle id="examples-title" className="mt-5">
              What a finished answer looks like.
            </SectionTitle>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outlineLight" onClick={() => setOpen(true)}>
              Open the sample report
            </Button>
            <Button variant="ink" onClick={onExploreAll}>
              Try your own
            </Button>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {SAMPLES.map((s, i) => (
            <Reveal key={s.card.title} delayMs={i * 90}>
              <div className="relative overflow-hidden" style={{ aspectRatio: "4 / 3", borderRadius: 2 }}>
                <img src={s.imageUrl} alt={s.imageAlt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              </div>
              <div className="relative -mt-16 px-4 sm:px-5">
                <VerdictCard data={s.card} compact />
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-[12px]" style={{ fontFamily: F.sans, color: C.inkMuted }}>
          Sample figures for illustration only. Photos are representative and do not show the sample addresses.
        </p>
      </div>

      <SampleReportModal open={open} onClose={() => setOpen(false)} />
    </section>
  );
}
