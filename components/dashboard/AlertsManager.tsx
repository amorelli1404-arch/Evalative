"use client";

/**
 * components/dashboard/AlertsManager.tsx
 *
 * Task 8: market + mortgage-rate alerts, plus historical scenario
 * comparison. Alerts are deliberately pull-based -- this panel just
 * displays each alert's live is_triggered status from GET /alerts
 * (routes/alerts.py), computed against already-synced data. There is no
 * email/push notification anywhere here; see schema/017_alert_preferences.sql
 * for why that's out of scope for this task. The forms that add an alert are
 * in AlertForms.tsx.
 *
 * The scenario-history section needs no new backend endpoint -- it reuses
 * the existing useDecisionJournal data (already fetched for the Portfolio
 * tab's per-row evaluation count) and simply groups it by scenario_type so
 * the user can see how a verdict changed across repeated real evaluations
 * over time ("historical scenario comparison" + "property re-evaluation"
 * are otherwise already fully supported: every run of the existing Run
 * Evaluation tab inserts a new evaluation_scenarios/decision_journal row,
 * it never overwrites one).
 */

import { useRef, useState } from "react";
import { describeRequestError } from "../../lib/api/client";
import type { Alert, DecisionJournalEntry } from "../../lib/api/client";
import { RESEARCH_LABELS } from "../../lib/dashboardHome";
import { formatMoment } from "../../lib/sourceMeta";
import { AddPropertyAlert, AddRateAlert } from "./AlertForms";
import { useAssumptions } from "./AssumptionsContext";
import { Card } from "./cards";
import type { PanelProps } from "./PremiumDashboard";
import SourcedContent from "./SourcedContent";
import { EmptyState, Skeleton, StatusDot } from "./states";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, TextAction } from "./ui";
import { useAlertsSource, useDecisionJournalSource, usePropertiesSource } from "./usePropertyData";

const SCENARIO_LABELS: Record<string, string> = RESEARCH_LABELS;
const RULE = `1px solid ${COLORS.hairline}`;

function describeAlert(alert: Alert, propertyAddress: string): string {
  if (alert.alert_type === "mortgage_rate") {
    const verb = alert.direction === "at_or_below" ? "falls to or below" : "rises to or above";
    return `Flag when the 30yr fixed rate ${verb} ${alert.target_rate_pct}%`;
  }
  const what = alert.alert_type === "price_change" ? "value" : "rent estimate";
  return `Flag when ${propertyAddress}'s ${what} moves by ${alert.threshold_pct}% or more`;
}

function triggeredText({ alert_type, current_value }: Alert): string {
  if (current_value === null) return "Triggered";
  return `Triggered. Now ${current_value}${alert_type === "mortgage_rate" ? "%" : "% change"}`;
}

function AlertRow({ alert, propertyAddress, onRemove }: { alert: Alert; propertyAddress: string; onRemove?: (id: string) => void }) {
  const description = describeAlert(alert, propertyAddress);
  return (
    <li className="flex items-start justify-between gap-4 py-3" style={{ borderTop: RULE }}>
      <div className="min-w-0">
        <p className="break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{description}</p>
        {alert.is_triggered && (
          <p className="mt-0.5 flex items-center gap-2" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ochre }}>
            <StatusDot color={COLORS.ochre} />{triggeredText(alert)}
          </p>
        )}
      </div>
      {onRemove && <span className="shrink-0"><TextAction onClick={() => onRemove(alert.id)}>Remove<span className="sr-only">: {description}</span></TextAction></span>}
    </li>
  );
}

function AlertsSection({ tier, onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const sourced = useAlertsSource();
  const { canWrite, addPropertyAlert, addMortgageRateAlert, removeAlert } = sourced;
  const { liveProperties } = usePropertiesSource();
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { propertyId, property } = connectedProperty;
  const propertyAddress = property ? `${property.address_line1}, ${property.city}` : undefined;

  const addressOf = (alert: Alert): string => {
    const saved = liveProperties?.find((candidate) => candidate.id === alert.property_id);
    if (saved) return `${saved.address_line1}, ${saved.city}`;
    return (alert.property_id === propertyId ? propertyAddress : undefined) ?? "another saved property";
  };

  const listRef = useRef<HTMLDivElement>(null);
  const [removedNote, setRemovedNote] = useState("");

  const attempt = async (failure: string, change: () => Promise<unknown>): Promise<boolean> => {
    setFormError(null);
    setRemovedNote("");
    setIsSaving(true);
    try {
      await change();
      return true;
    } catch (err) {
      setFormError(`${failure} ${describeRequestError(err)}`);
      return false;
    } finally {
      setIsSaving(false);
    }
  };
  // The Remove button goes with its row, so the keyboard moves to the list it was in.
  const handleRemove = async (id: string) => {
    if (!(await attempt("The alert was not removed.", () => removeAlert(id)))) return;
    setRemovedNote("Alert removed.");
    listRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="flex flex-col gap-4">
      <Card titleId="alerts-title" title="Alerts" description="Checked each time you open this page. They are shown here, not sent by email or as push notifications.">
        <p role="status" className="sr-only">{removedNote}</p>
        <div ref={listRef} tabIndex={-1} role="group" aria-label="Your alerts" style={{ outline: "none" }}>
        <SourcedContent sourced={sourced} subject="your alerts" skeleton={<Skeleton label="Loading your alerts" variant="rows" rows={3} />} onNavigate={onNavigate}>
          {(alerts, isDemo) =>
            alerts.length === 0 ? (
              <EmptyState title="No alerts set up yet">{canWrite ? "Add one below. It will be listed here, and marked once it is triggered." : "Alerts you add will be listed here, and marked once they are triggered."}</EmptyState>
            ) : (
              <ul>
                {alerts.map((alert) => (
                  <AlertRow key={alert.id} alert={alert} propertyAddress={isDemo ? "the sample property" : addressOf(alert)} onRemove={canWrite ? (id) => void handleRemove(id) : undefined} />
                ))}
              </ul>
            )
          }
        </SourcedContent>
        </div>
        {tier === "pro" && <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Alerts are available on every plan.</p>}
      </Card>

      {formError && <p role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{formError}</p>}

      {canWrite && (
        <div className="grid md:grid-cols-2 gap-4">
          <AddPropertyAlert
            isConnected={propertyId !== null}
            address={propertyAddress}
            isSaving={isSaving}
            onInvalid={setFormError}
            onAdd={(type, threshold) => { if (propertyId) void attempt("The alert was not added.", () => addPropertyAlert(propertyId, type, threshold)); }}
          />
          <AddRateAlert isSaving={isSaving} onInvalid={setFormError} onAdd={(target, direction) => void attempt("The alert was not added.", () => addMortgageRateAlert(target, direction))} />
        </div>
      )}
    </div>
  );
}

function ScenarioHistorySection({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const sourced = useDecisionJournalSource();
  return (
    <Card
      titleId="scenario-history-title"
      title="Scenario history"
      description="Every evaluation run for this property, grouped by scenario, so you can see how the verdict changed as the data changed. Running a scenario again never overwrites a past result."
    >
      <SourcedContent sourced={sourced} subject="evaluation history" skeleton={<Skeleton label="Loading evaluation history" variant="rows" rows={4} />} onNavigate={onNavigate}>
        {(entries) => <HistoryGroups entries={entries} />}
      </SourcedContent>
    </Card>
  );
}

function HistoryGroups({ entries }: { entries: DecisionJournalEntry[] }) {
  const grouped = entries.reduce<Record<string, DecisionJournalEntry[]>>((acc, entry) => ({
    ...acc,
    [entry.scenario_type]: [...(acc[entry.scenario_type] ?? []), entry],
  }), {});
  if (entries.length === 0) {
    return <EmptyState title="No evaluations run on this property yet">Each one you run will be kept here with its date and result.</EmptyState>;
  }
  return (
    <div className="flex flex-col gap-6">
      {Object.entries(grouped).map(([scenarioType, scenarioEntries]) => (
        <div key={scenarioType}>
          <h4 className="mb-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{SCENARIO_LABELS[scenarioType] ?? scenarioType}</h4>
          <ul>{scenarioEntries.map((entry) => <HistoryRow key={entry.id} entry={entry} />)}</ul>
          {scenarioEntries.length < 2 && (
            <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
              Only one evaluation so far. Run this scenario again later to build a comparison.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function HistoryRow({ entry }: { entry: DecisionJournalEntry }) {
  return (
    <li className="grid sm:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,auto)] items-baseline gap-x-6 gap-y-0.5 py-3" style={{ borderTop: RULE }}>
      <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{formatMoment(entry.shown_at) ?? "Date not recorded"}</span>
      <span className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{entry.card_verdict_line}</span>
      <span className="min-w-0 break-words sm:text-right" style={{ ...TYPE.figure, fontSize: TYPE.body.fontSize, fontWeight: 600, color: COLORS.ink }}>{entry.card_number_line}</span>
    </li>
  );
}

export default function AlertsManager(props: PanelProps) {
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        className=""
        level="view"
        eyebrow="History & alerts"
        title="What are you watching, and what has changed?"
        description="Alerts you set on value, rent or mortgage rates, and every evaluation you have run."
      />
      <AlertsSection {...props} />
      <ScenarioHistorySection onNavigate={props.onNavigate} />
    </div>
  );
}
