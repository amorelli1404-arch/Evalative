import { WORDMARK, WORDMARK_LETTERS } from "./outlines";

/**
 * components/marketing/brand/Wordmark.tsx
 *
 * The Evalative wordmark, drawn from its outlines in the current text colour
 * (`WORDMARK_INK` on light ground, `WORDMARK_LIGHT` on dark). Always the whole
 * word on its own; `mark="E"` is its first letter, for places too small for it.
 *
 * `weight` thickens the strokes by that many units (1000 to the em). Small
 * sizes need a little, or the hairlines vanish on a phone.
 *
 * Decorative unless it gets a `title`: the link around it names the site.
 */
export default function Wordmark({ height = 24, mark, weight = 0, title, className }: { height?: number; mark?: "E"; weight?: number; title?: string; className?: string }) {
  const box = mark ? { x: -10, y: -640, width: 510, height: 655 } : WORDMARK;
  const letters = mark ? WORDMARK_LETTERS.slice(0, 1) : WORDMARK_LETTERS;
  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      width={Math.round((height * box.width) / box.height)}
      height={height}
      fill="currentColor"
      stroke={weight ? "currentColor" : undefined}
      strokeWidth={weight || undefined}
      strokeLinejoin="round"
      className={className}
      data-wordmark={mark ?? "word"}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      {letters.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
