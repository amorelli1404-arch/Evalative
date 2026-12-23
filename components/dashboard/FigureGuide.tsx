/**
 * components/dashboard/FigureGuide.tsx
 *
 * The key to the labels beside the figures, and where a homeowner can look up
 * figures they can rely on. Folded under every view that shows an analysis.
 */

import { FIGURE_KINDS, FIGURE_KIND_ORDER, FIGURE_SOURCES } from "../../lib/figureKinds";
import FigureMark from "./FigureMark";
import { COLORS, TYPE } from "./theme";
import { Disclosure } from "./ui";

const TERM = { ...TYPE.caption, fontWeight: 550, color: COLORS.ink } as const;

export default function FigureGuide() {
  return (
    <section aria-label="About the figures" className="no-print mt-8 px-1">
      <Disclosure summary="What the labels beside the figures mean">
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 max-w-4xl">
          {FIGURE_KIND_ORDER.map((kind) => (
            <div key={kind}>
              <dt style={TERM}><FigureMark kind={kind} /></dt>
              <dd className="mt-0.5">{FIGURE_KINDS[kind].meaning}</dd>
            </div>
          ))}
        </dl>
      </Disclosure>
      <Disclosure summary="Where to find figures you can rely on">
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 max-w-4xl">
          {FIGURE_SOURCES.map(({ figure, where }) => (
            <div key={figure}>
              <dt style={TERM}>{figure}</dt>
              <dd className="mt-0.5">{where}</dd>
            </div>
          ))}
        </dl>
      </Disclosure>
    </section>
  );
}
