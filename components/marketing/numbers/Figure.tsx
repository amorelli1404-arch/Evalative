"use client";

// components/marketing/numbers/Figure.tsx
//
// A large figure in the letters of the logo. With `play` it counts up once,
// when it comes into view; after that, and whenever it changes, it simply is
// what it says. The true figure is in the page as text from the start and is
// what screen readers and printers get.
//
//   <Figure value="+$80,755" />            counts once when first seen
//   <Figure value={…} play={false} />      stands still (plan prices)
//
// The size comes from the font-size around it.

import { useEffect, useRef, type CSSProperties } from "react";
import "./figure.css";

const COUNT_MS = 1300;

/** "+$80,755" as its sign, the number and what follows it; null when there is nothing to count. */
function read(value: string) {
  const found = /^(\D*)([\d,]+(?:\.(\d+))?)(\D*)$/.exec(value);
  if (!found) return null;
  const decimals = found[3]?.length ?? 0;
  // One format for the whole count: toLocaleString would look it up again in every frame.
  const form = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return {
    end: Number(found[2].replace(/,/g, "")),
    write: (n: number) => `${found[1]}${form.format(n)}${found[4]}`,
  };
}

export interface FigureProps {
  /** The figure as it is written: "+$80,755", "84%". */
  value: string;
  /** Read out instead of the bare figure, e.g. "about $80,755 ahead". */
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
    // Into the same text node, and only when a digit has changed: each change lays the line out again.
    // A browser that translates the page puts elements of its own there; then the whole content is replaced.
    const say = (text: string) => {
      const letters = box.firstChild;
      if (letters?.nodeType !== Node.TEXT_NODE || letters !== box.lastChild) box.textContent = text;
      else if (letters.nodeValue !== text) letters.nodeValue = text;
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
