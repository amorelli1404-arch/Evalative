"use client";

/**
 * components/dashboard/AlertsManager.tsx
 *
 * Task 8: market + mortgage-rate alerts, plus historical scenario
 * comparison. Alerts are deliberately pull-based -- this panel just
 * displays each alert's live is_triggered status from GET /alerts
 * (routes/alerts.py), computed against already-synced data. There is no
 * email/push notification anywhere here; see schema/017_alert_preferences.sql
 * for why that's out of scope for this task.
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

import { useState } from "react";
import SourcedContent from "./SourcedContent";
import { describeRequestError } from "../../lib/api/client";
import { useAlertsSource, useDecisionJournalSource, usePropertiesSource } from "./usePropertyData";
import { COLORS, FONT_FAMILY } from "./theme";
import type { Alert, DecisionJournalEntry } from "../../lib/api/client";
import { useAssumptions } from "./AssumptionsContext";
import { INPUT_STYLE, Panel, SectionHeader, SectionTitle, Eyebrow } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

// The backend's own limits.
const MAX_CHANGE_PERCENT = 100;
const MAX_RATE_PERCENT = 25;

/** The number typed, or null when it is empty, not a number, or outside 0 to `max`. */
function readPercent(text: string, max: number): number | null {
  const value = Number(text);
  return text.trim() !== "" && Number.isFinite(value) && value > 0 && value <= max ? value : null;
}

const SCENARIO_LABELS: Record<string, string> = {
  renovation_roi: "Renovation ROI",
  sell_vs_rent: "Sell vs. Rent",
  rent_vs_buy: "Rent vs. Buy",
  refinance: "Refinance",
};

function describeAlert(alert: Alert, propertyAddress: string | undefined): string {
  if (alert.alert_type === "mortgage_rate") {
    const verb = alert.direction === "at_or_below" ? "falls to or below" : "rises to or above";
    return `Notify when the 30yr fixed rate ${verb} ${alert.target_rate_pct}%`;
  }
  const what = alert.alert_type === "price_change" ? "value" : "rent estimate";
  const address = propertyAddress ?? "this property";
  return `Notify when ${address}'s ${what} moves by ${alert.threshold_pct}% or more`;
}

function AlertRow({ alert, propertyAddress, onRemove }: { alert: Alert; propertyAddress: string | undefined; onRemove?: (id: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 border-t" style={{ borderColor: COLORS.hairline }}>
      <div>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {describeAlert(alert, propertyAddress)}
        </p>
        {alert.is_triggered && (
          <span
            className="inline-block mt-1 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded-sm"
            style={{ backgroundColor: COLORS.goldSoft, color: COLORS.gold, fontFamily: FONT_FAMILY.body }}
          >
            Triggered{alert.current_value !== null ? ` -- current: ${alert.current_value}${alert.alert_type === "mortgage_rate" ? "%" : "% change"}` : ""}
          </span>
        )}
      </div>
      {onRemove && (
        <button type="button" onClick={() => onRemove(alert.id)} className="text-xs underline shrink-0" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Remove
        </button>
      )}
    </div>
  );
}

function AlertsSection({ tier, onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const sourced = useAlertsSource();
  const { canWrite, addPropertyAlert, addMortgageRateAlert, removeAlert } = sourced;
  const [propertyThreshold, setPropertyThreshold] = useState("3");
  const [propertyAlertType, setPropertyAlertType] = useState<"price_change" | "rent_change">("price_change");
  const [rateTarget, setRateTarget] = useState("6.0");
  const [rateDirection, setRateDirection] = useState<"at_or_below" | "at_or_above">("at_or_below");
  const [formError, setFormError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const { liveProperties } = usePropertiesSource();

  const propertyId = connectedProperty.propertyId;
  const propertyAddress = connectedProperty.property
    ? `${connectedProperty.property.address_line1}, ${connectedProperty.property.city}`
    : undefined;

  const addressOf = (alert: Alert): string => {
    const saved = liveProperties?.find((property) => property.id === alert.property_id);
    if (saved) return `${saved.address_line1}, ${saved.city}`;
    return (alert.property_id === propertyId ? propertyAddress : undefined) ?? "another saved property";
  };

  const attempt = async (failure: string, change: () => Promise<unknown>) => {
    setFormError(null);
    setIsSaving(true);
    try {
      await change();
    } catch (err) {
      setFormError(`${failure} ${describeRequestError(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddPropertyAlert = () => {
    if (!propertyId) return;
    const threshold = readPercent(propertyThreshold, MAX_CHANGE_PERCENT);
    if (threshold === null) return setFormError(`Enter a change between 0.1% and ${MAX_CHANGE_PERCENT}%.`);
    void attempt("The alert was not added.", () => addPropertyAlert(propertyId, propertyAlertType, threshold));
  };

  const handleAddRateAlert = () => {
    const target = readPercent(rateTarget, MAX_RATE_PERCENT);
    if (target === null) return setFormError(`Enter a mortgage rate between 0.1% and ${MAX_RATE_PERCENT}%.`);
    void attempt("The alert was not added.", () => addMortgageRateAlert(target, rateDirection));
  };

  const handleRemove = (id: string) => void attempt("The alert was not removed.", () => removeAlert(id));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle className="mb-1">Alerts</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Checked each time you open this page. There are no emails or push notifications yet.
        </p>
      </div>

      {canWrite && <div className="grid md:grid-cols-2 gap-4">
        <Panel padding="p-4">
          <Eyebrow>Market alert for your connected property</Eyebrow>
          {propertyId ? (
            <div className="flex flex-col gap-2">
              <select
                aria-label="What to watch"
                value={propertyAlertType}
                onChange={(e) => setPropertyAlertType(e.target.value as "price_change" | "rent_change")}
                className="px-2 py-1.5 text-sm rounded-sm border"
                style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
              >
                <option value="price_change">Value change</option>
                <option value="rent_change">Rent estimate change</option>
              </select>
              <div className="flex gap-2">
                <input
                  aria-label="Change threshold, percent"
                  type="number" min={0.1} step={0.1} value={propertyThreshold}
                  onChange={(e) => setPropertyThreshold(e.target.value)}
                  className="w-20 px-2 py-1.5 text-sm rounded-sm border"
                  style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
                />
                <span className="text-sm self-center" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>% or more</span>
              </div>
              <button
                onClick={handleAddPropertyAlert}
                disabled={isSaving}
                className="px-3 py-1.5 text-sm rounded-sm self-start disabled:opacity-60"
                style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
              >
                Add alert
              </button>
            </div>
          ) : (
            <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Connect a property first, under My Properties.
            </p>
          )}
        </Panel>

        <Panel padding="p-4">
          <Eyebrow>Mortgage-rate alert</Eyebrow>
          <div className="flex flex-col gap-2">
            <select
              aria-label="Rate direction"
              value={rateDirection}
              onChange={(e) => setRateDirection(e.target.value as "at_or_below" | "at_or_above")}
              className="px-2 py-1.5 text-sm rounded-sm border"
              style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
            >
              <option value="at_or_below">Falls to or below</option>
              <option value="at_or_above">Rises to or above</option>
            </select>
            <div className="flex gap-2">
              <input
                aria-label="Target mortgage rate, percent"
                type="number" min={0.1} step={0.125} value={rateTarget}
                onChange={(e) => setRateTarget(e.target.value)}
                className="w-20 px-2 py-1.5 text-sm rounded-sm border"
                style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
              />
              <span className="text-sm self-center" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>%</span>
            </div>
            <button
              onClick={handleAddRateAlert}
              disabled={isSaving}
              className="px-3 py-1.5 text-sm rounded-sm self-start disabled:opacity-60"
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
            >
              Add alert
            </button>
          </div>
        </Panel>
      </div>}

      {formError && (
        <p role="alert" className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{formError}</p>
      )}

      <Panel>
        <SourcedContent sourced={sourced} subject="your alerts" lines={3} onNavigate={onNavigate}>
          {(alerts, isDemo) =>
            alerts.length === 0 ? (
              <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>No alerts set up yet.</p>
            ) : (
              <>
                {alerts.map((alert) => (
                  <AlertRow key={alert.id} alert={alert} propertyAddress={isDemo ? "the sample property" : addressOf(alert)} onRemove={canWrite ? handleRemove : undefined} />
                ))}
              </>
            )
          }
        </SourcedContent>
      </Panel>
      {tier === "pro" && (
        <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Alerts are available on every plan.
        </p>
      )}
    </div>
  );
}

function ScenarioHistorySection({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const sourced = useDecisionJournalSource();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle className="mb-1">Scenario history</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Every evaluation run for this property, grouped by scenario, so you can see how the verdict changed as the data
          changed. Running a scenario again never overwrites a past result.
        </p>
      </div>
      <SourcedContent sourced={sourced} subject="evaluation history" lines={3} onNavigate={onNavigate}>
        {(entries) => <HistoryGroups entries={entries} />}
      </SourcedContent>
    </div>
  );
}

function HistoryGroups({ entries }: { entries: DecisionJournalEntry[] }) {
  const grouped = entries.reduce<Record<string, DecisionJournalEntry[]>>((acc, entry) => ({
    ...acc,
    [entry.scenario_type]: [...(acc[entry.scenario_type] ?? []), entry],
  }), {});
  if (entries.length === 0) {
    return <Panel><p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>No evaluations run on this property yet.</p></Panel>;
  }
  return (
    <div className="flex flex-col gap-4">
      {Object.entries(grouped).map(([scenarioType, scenarioEntries]) => (
          <Panel key={scenarioType} padding="p-4">
            <Eyebrow>{SCENARIO_LABELS[scenarioType] ?? scenarioType}</Eyebrow>
            {scenarioEntries.length < 2 && (
              <p className="text-xs mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Only one evaluation so far. Run this scenario again later to build a comparison.
              </p>
            )}
            <div className="flex flex-col gap-2">
              {scenarioEntries.map((entry) => (
                <div key={entry.id} className="flex justify-between gap-3 text-sm border-t pt-2" style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body }}>
                  <span style={{ color: COLORS.inkMuted }}>{new Date(entry.shown_at).toLocaleDateString()}</span>
                  <span style={{ color: COLORS.ink }}>{entry.card_verdict_line}</span>
                  <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{entry.card_number_line}</span>
                </div>
              ))}
            </div>
          </Panel>
        ))}
    </div>
  );
}

export default function AlertsManager(props: PanelProps) {
  return (
    <div className="flex flex-col gap-14">
      <SectionHeader
        className="max-w-3xl"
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
