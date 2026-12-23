"use client";

/**
 * components/dashboard/home/CustomizePanel.tsx
 *
 * Which sections the dashboard shows and in what order, for the current
 * role. Every change applies (and is stored) at once, so there is nothing
 * to save and "Done" only closes the panel. Reset goes back to the layout for
 * the user's goals.
 */

import { motion } from "framer-motion";
import { layoutForObjectives } from "../../../lib/profile";
import { HOME_WIDGETS, ROLE_LABEL, moveWidget, toggleWidget, type HomeLayout, type HomeWidgetKey } from "../../../lib/workspacePrefs";
import { MARKER_MOVE } from "../motion";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import { Icon } from "../workspace/icons";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";

function MoveButton({ step, label, isAtEnd, onMove }: { step: -1 | 1; label: string; isAtEnd: boolean; onMove: () => void }) {
  return (
    <button
      type="button"
      // Not `disabled`: reaching the end would drop keyboard focus.
      aria-disabled={isAtEnd}
      aria-label={`Move ${label} ${step < 0 ? "up" : "down"}`}
      onClick={(event) => {
        const button = event.currentTarget;
        onMove();
        // Reordering moves the row in the page, which can blur it.
        window.requestAnimationFrame(() => button.focus());
      }}
      className="ws-icon-button"
      style={{ opacity: isAtEnd ? 0.35 : undefined }}
    >
      <Icon name={step < 0 ? "up" : "down"} size={16} />
    </button>
  );
}

export default function CustomizePanel({ onClose }: { onClose: () => void }) {
  const { prefs, updatePrefs } = useWorkspace();
  const { profile } = useProfile();
  const { role } = prefs;
  const layout = prefs.layouts[role];
  const change = (edit: (layout: HomeLayout) => HomeLayout) =>
    updatePrefs((current) => ({ ...current, layouts: { ...current.layouts, [current.role]: edit(current.layouts[current.role]) } }));

  return (
    <section aria-label="Customize the dashboard" className="ws-panel no-print p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Sections on your {ROLE_LABEL[role].toLowerCase()} dashboard. Changes apply right away and are kept in this browser.</p>
        <div className="flex items-center gap-4">
          <TextAction onClick={() => change(() => layoutForObjectives(profile.objectives, role))}>Reset</TextAction>
          <PrimaryButton size="sm" onClick={onClose}>Done</PrimaryButton>
        </div>
      </div>
      <ol className="grid">
        {layout.order.map((key: HomeWidgetKey, index) => {
          const widget = HOME_WIDGETS[key];
          const isShown = !layout.hidden.includes(key);
          return (
            <motion.li key={key} layout="position" layoutDependency={layout.order} transition={MARKER_MOVE} className="flex items-center gap-3 py-1.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <input id={`widget-${key}`} type="checkbox" checked={isShown} onChange={() => change((current) => toggleWidget(current, key))} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
              <label htmlFor={`widget-${key}`} className="flex-1 min-w-0 py-1 cursor-pointer">
                <span className="block" style={{ ...TYPE.body, fontWeight: 500, color: isShown ? COLORS.ink : COLORS.inkMuted }}>{widget.label}</span>
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{widget.description}</span>
              </label>
              <MoveButton step={-1} label={widget.label} isAtEnd={index === 0} onMove={() => change((current) => moveWidget(current, key, -1))} />
              <MoveButton step={1} label={widget.label} isAtEnd={index === layout.order.length - 1} onMove={() => change((current) => moveWidget(current, key, 1))} />
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
