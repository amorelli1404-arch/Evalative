"use client";

/**
 * components/dashboard/personal/agency/InviteMany.tsx
 *
 * Many people invited at once: paste a list or choose a file, look at who
 * will be invited, then press one button. Nothing is sent before that, and
 * going back to change the list keeps it.
 */

import { useState } from "react";
import { readInviteList, type InviteList } from "../../../../lib/agency/inviteList";
import type { AgencyState } from "../../../../lib/api/agency";
import { COLORS, SPACE, TYPE } from "../../theme";
import InviteCheck from "./InviteCheck";
import InviteSource from "./InviteSource";

interface InviteManyProps {
  state: AgencyState;
  agency: NonNullable<AgencyState["agency"]>;
  onDone: (text: string) => void;
  onCancel: () => void;
}

export default function InviteMany({ state, agency, onDone, onCancel }: InviteManyProps) {
  const [text, setText] = useState("");
  /** Null while the list is still being put in. */
  const [list, setList] = useState<InviteList | null>(null);
  /** The list to look at next, or what is wrong with it. */
  const read = (next: string): string | null => {
    setText(next);
    const found = readInviteList(next, state.teams);
    if ("error" in found) return found.error;
    setList(found);
    return null;
  };
  return (
    <section aria-labelledby="invite-many-title" className={`pt-5 ${SPACE.block}`} style={{ borderTop: `1px solid ${COLORS.hairline}` }} data-unsaved={text.trim() === "" ? undefined : ""}>
      <h4 id="invite-many-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Add many people</h4>
      {list === null
        ? <InviteSource text={text} onText={setText} onRead={read} onCancel={onCancel} />
        : <InviteCheck list={list} state={state} agency={agency} onBack={() => setList(null)} onDone={onDone} onCancel={onCancel} />}
    </section>
  );
}
