"use client";

// components/marketing/numbers/Figure.tsx
//
// A large figure in the letters of the logo. With `play` it counts up once,
// when it comes into view; after that, and whenever it changes, it simply is
// what it says. The true figure is in the page as text from the start and is
// what screen readers and printers get.
//
//   <Figure value="+$48,171" />            counts once when first seen
//   <Figure value={…} play={false} />      stands still (plan prices)
//
// The size comes from the font-size around it.

import { useEffect, useRef, type CSSProperties } from "react";
import "./figure.css";

const COUNT_MS = 1300;

/** "+$48,171" as its sign, the number and what follows it; null when there is nothing to count. */
function read(value: string) {
  const found = /^(\D*)([\d,]+(?:\.(\d+))?)(\D*)$/.exec(value);
  if (!found) return null;
  const decimals = found[3]?.length ?? 0;
  const form = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  return {
    end: Number(found[2].replace(/,/g, "")),
    write: (n: number) => `${found[1]}${n.toLocaleString("en-US", form)}${found[4]}`,
  };
}

export interface FigureProps {
  /** The figure as it is written: "+$48,171", "84%". */
  value: string;
  /** Read out instead of the bare figure, e.g. "about $48,171 ahead". */
  label?: string;
  play?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function Figure({ value, label, play = true, className = "", style }: FigureProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const counted = useRef(false);

  useEffect(() => {
    const root = ref.current;
    const box = root?.lastElementChild as HTMLElement | null;
    const figure = read(value);
    if (!play || counted.current || !root || !box || !figure || !("IntersectionObserver" in window)) return;
    const calm = () => !document.documentElement.classList.contains("motion-ok");
    // Whoever can read it already has read it.
    if (calm() || root.getBoundingClientRect().top < window.innerHeight) return;

    let frame = 0;
    const say = (text: string) => {
      box.textContent = text;
    };
    // Its place is kept while it grows.
    box.style.minWidth = `${box.offsetWidth}px`;
    say(figure.write(0));
    const finish = () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      say(root.dataset.figure ?? value); // it may have changed on the way
      box.style.minWidth = "";
    };
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        counted.current = true;
        // Raced past, or motion switched off meanwhile: it is simply there.
        if (calm() || e.boundingClientRect.bottom < 0) return finish();
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
          if (t === 1) return finish();
          say(figure.write(figure.end * (1 - (1 - t) ** 4)));
          frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.6, rootMargin: "1000000px 0px 0px 0px" },
    );
    seen.observe(root);
    return finish;
  }, [play, value]);

  return (
    <span ref={ref} className={`count ${className}`} style={style} data-figure={value}>
      <span className="sr-only">{label ?? value}</span>
      <span aria-hidden="true" className="count__shown">
        {value}
      </span>
    </span>
  );
}
