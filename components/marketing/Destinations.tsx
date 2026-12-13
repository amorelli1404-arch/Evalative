"use client";

import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

interface Destination {
  imageUrl: string;
  imageAlt: string;
  label: string;
}

const DESTINATIONS: Destination[] = [
  {
    imageUrl: "https://images.unsplash.com/photo-1611005813863-6c1bc3d3908b?auto=format&fit=crop&w=1000&q=80",
    imageAlt: "Downtown Austin, TX skyline",
    label: "Austin, TX",
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec?auto=format&fit=crop&w=1000&q=80",
    imageAlt: "A tree-lined suburban street",
    label: "Suburban Markets",
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1755103114153-eb0a66e3725a?auto=format&fit=crop&w=1000&q=80",
    imageAlt: "A modern apartment building",
    label: "Growing Cities",
  },
];

export default function Destinations() {
  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20">
        <Reveal className="mb-10">
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontSize: "32px", fontWeight: 800, color: MARKETING_COLORS.ink }}>
            Markets we evaluate in
          </h2>
        </Reveal>

        <div className="grid sm:grid-cols-3 gap-6">
          {DESTINATIONS.map((d, i) => (
            <Reveal key={d.label} delayMs={i * 110} className="group relative overflow-hidden" style={{ aspectRatio: "3 / 4", borderRadius: 2 }}>
              <img
                src={d.imageUrl}
                alt={d.imageAlt}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
              />
              <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(0,0,0,0.75) 100%)" }} />
              <div className="absolute inset-0 flex items-end justify-center pb-6">
                <span
                  className="text-xl font-semibold"
                  style={{ fontFamily: MARKETING_FONT.sans, color: "#FFFFFF" }}
                >
                  {d.label}
                </span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
