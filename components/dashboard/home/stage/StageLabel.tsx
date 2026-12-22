import type { ReactNode } from "react";
import { COLORS, TYPE } from "../../theme";

/** The small heading of a panel over the photo. */
export function StageLabel({ id, children, action }: { id: string; children: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h3 id={id} style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{children}</h3>
      {action}
    </div>
  );
}
