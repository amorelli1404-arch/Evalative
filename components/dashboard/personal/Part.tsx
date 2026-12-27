"use client";

import type { ReactNode } from "react";
import { Card } from "../cards";
import { StatusDot } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";

interface PartProps {
  title: string;
  description?: string;
  /** What was just saved here. The page announces it, so this copy is for the eye only. */
  saved?: string | null;
  children: ReactNode;
}

/** One card of the settings. */
export default function Part({ title, description, saved = null, children }: PartProps) {
  return (
    <Card
      title={title}
      description={description}
      action={saved ? <p aria-hidden="true" className="ws-enter flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.moss }}><StatusDot color={COLORS.moss} />{saved}</p> : undefined}
    >
      <div className={SPACE.block}>{children}</div>
    </Card>
  );
}
