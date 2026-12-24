import type { DueState } from "../../../lib/followUps";
import { COLORS, TYPE } from "../theme";

const DUE_COLOR: Record<DueState["tone"], string> = { overdue: COLORS.clay, today: COLORS.ochre, later: COLORS.inkMuted };

/** When a next step is due. The words say it; the colour only repeats it. */
export default function DueText({ due }: { due: DueState }) {
  return <span className="block" style={{ ...TYPE.caption, color: DUE_COLOR[due.tone] }}>{due.label}</span>;
}
