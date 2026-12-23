/**
 * components/dashboard/FigureMark.tsx
 *
 * What kind of figure this is, in two words and a dot (lib/figureKinds.ts).
 * The dot is filled once somebody has stood behind the figure: the reader, or
 * a named source.
 */

import { FIGURE_KINDS, type FigureKind } from "../../lib/figureKinds";
import { DATA_TAG_COLOR } from "./states";

const DOT_PX = 7;

export default function FigureMark({ kind }: { kind: FigureKind }) {
  const { label } = FIGURE_KINDS[kind];
  const color = DATA_TAG_COLOR[label as keyof typeof DATA_TAG_COLOR];
  const isFilled = kind === "yours" || kind === "external";
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" style={{ color }}>
      <span aria-hidden="true" className="inline-block shrink-0 rounded-full" style={{ width: DOT_PX, height: DOT_PX, border: `1.5px solid ${color}`, backgroundColor: isFilled ? color : "transparent" }} />
      {label}
    </span>
  );
}
