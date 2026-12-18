"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle } from "./ui";

interface Market {
  imageUrl: string;
  imageAlt: string;
  label: string;
  note: string;
}

// Photos: Unsplash License (Austin skyline photo 1611005813863; SnapSaga
// @catauggie; Haberdoedas). Representative images, not coverage claims.
const MARKETS: Market[] = [
  {
    imageUrl: "https://images.unsplash.com/photo-1611005813863-6c1bc3d3908b?auto=format&fit=crop&w=1000&q=75",
    imageAlt: "Downtown Austin, Texas skyline",
    label: "Fast-growing metros",
    note: "Where rent and price trends move quickly.",
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec?auto=format&fit=crop&w=1000&q=75",
    imageAlt: "A tree-lined suburban street",
    label: "Suburban neighborhoods",
    note: "Most renovate and sell-or-rent questions start here.",
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1755103114153-eb0a66e3725a?auto=format&fit=crop&w=1000&q=75",
    imageAlt: "A modern apartment building",
    label: "City apartments",
    note: "Rent or buy is the everyday question in dense cities.",
  },
];

export default function Destinations() {
  return (
    <section id="markets" aria-labelledby="markets-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <Reveal className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <div>
            <Eyebrow>Built for the US market</Eyebrow>
            <SectionTitle id="markets-title" className="mt-5">
              One method, wherever the home is.
            </SectionTitle>
          </div>
          <Lede className="max-w-[460px] lg:justify-self-end">
            Designed around US prices, mortgage rates and public housing data. How confident a verdict can be depends on how
            much local data exists, and the card always tells you.
          </Lede>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {MARKETS.map((m, i) => (
            <Reveal key={m.label} delayMs={i * 90}>
              <figure className="group">
                <div className="relative aspect-[4/3] overflow-hidden sm:aspect-[4/5]" style={{ borderRadius: 2 }}>
                  <img
                    src={m.imageUrl}
                    alt={m.imageAlt}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <figcaption className="mt-4">
                  <span className="block" style={{ fontFamily: F.display, fontSize: "22px", fontWeight: 600, color: C.ink }}>
                    {m.label}
                  </span>
                  <span className="mt-1 block" style={{ fontFamily: F.sans, fontSize: "14px", color: C.inkMuted }}>
                    {m.note}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
