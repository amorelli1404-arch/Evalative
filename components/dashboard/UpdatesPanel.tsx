"use client";

/**
 * components/dashboard/UpdatesPanel.tsx
 *
 * Changes the backend has noticed since the last visit: a property's value
 * or rent moving, or the mortgage rate. Only real notifications are listed
 * (useNotificationsSource); there is no sample list. Signed out, the panel
 * is not shown at all; when the list cannot be read it says so quietly.
 * Marking an item read shows at once and is undone, with a short note, if
 * the server refuses.
 */

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import type { Notification } from "../../lib/api/client";
import { formatSignedPercent } from "../../lib/chartScale";
import { formatAsOf } from "../../lib/sourceMeta";
import { EASE_EDITORIAL } from "./motion";
import { EmptyState, Skeleton, StatusDot, UnavailableState } from "./states";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, TextAction } from "./ui";
import { useNotificationsSource } from "./usePropertyData";

export const UPDATES_ANCHOR = "updates";
const SHOWN = 5;

const KIND_LABEL: Record<Notification["kind"], string> = {
  price_change: "Value",
  rent_change: "Rent",
  mortgage_rate: "Mortgage rate",
};

function changeColor(item: Notification): string {
  if (item.change_pct === null || item.change_pct === 0) return COLORS.inkMuted;
  // A falling mortgage rate is good news; a falling value or rent is not.
  const isGood = item.kind === "mortgage_rate" ? item.change_pct < 0 : item.change_pct > 0;
  return isGood ? COLORS.moss : COLORS.clay;
}

export default function UpdatesPanel() {
  const updates = useNotificationsSource({ limit: 20 });
  const [problem, setProblem] = useState<string | null>(null);

  // Signed out (or nothing to ask for yet): no panel at all.
  if (updates.source === "none" && !updates.isLoading && !updates.error) return null;

  const list = updates.data?.notifications ?? [];
  const unread = updates.data?.unread_count ?? 0;

  const run = (action: () => Promise<void>) => {
    setProblem(null);
    action().catch(() => setProblem("That could not be saved. Nothing was changed; try again in a moment."));
  };

  return (
    <section id={UPDATES_ANCHOR} aria-labelledby="updates-title" className="ws-anchor">
      <SectionHeader
        id="updates-title"
        eyebrow={unread > 0 ? `Updates · ${unread} new` : "Updates"}
        title="What has changed"
        action={unread > 0 ? <TextAction onClick={() => run(updates.markAllRead)}>Mark all read</TextAction> : undefined}
      />
      {updates.isLoading ? (
        <Skeleton label="Loading your updates" variant="rows" rows={3} />
      ) : updates.error || updates.source === "none" ? (
        <UnavailableState what="Updates">Changes to your properties&apos; values, rents and the mortgage rate could not be read right now. Nothing is shown in their place.</UnavailableState>
      ) : list.length === 0 ? (
        <EmptyState title="Nothing has changed yet">Value, rent and mortgage-rate changes on your properties are checked daily and listed here.</EmptyState>
      ) : (
        <ul>
          <AnimatePresence initial={false}>
            {list.slice(0, SHOWN).map((item) => {
              const isUnread = item.read_at === null;
              return (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
                  className="py-3.5 flex gap-3"
                  style={{ borderTop: `1px solid ${COLORS.hairline}` }}
                >
                  <span className="pt-1.5 shrink-0" aria-hidden="true">
                    <StatusDot color={isUnread ? COLORS.accent : COLORS.lineStrong} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>
                        {KIND_LABEL[item.kind]}
                        {isUnread && <span className="sr-only"> (new)</span>}
                      </span>
                      <span style={{ ...TYPE.source, color: COLORS.inkFaint }}>{formatAsOf(item.created_at) ?? ""}</span>
                    </div>
                    <p className="mt-1" style={{ ...TYPE.body, fontWeight: isUnread ? 600 : 500, color: COLORS.ink }}>
                      {item.title}
                      {item.change_pct !== null && (
                        <span className="ml-2" style={{ ...TYPE.figure, fontSize: "13px", color: changeColor(item) }}>{formatSignedPercent(item.change_pct)}</span>
                      )}
                    </p>
                    <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{item.body}</p>
                    {isUnread && (
                      <span className="mt-1.5 inline-block">
                        <TextAction onClick={() => run(() => updates.markRead(item.id))}>Mark read<span className="sr-only">: {item.title}</span></TextAction>
                      </span>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
      {list.length > SHOWN && (
        <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkFaint }}>Showing the latest {SHOWN} of {list.length}.</p>
      )}
      {problem && <p role="alert" className="mt-3" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
    </section>
  );
}
