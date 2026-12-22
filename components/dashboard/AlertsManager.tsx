"use client";

/**
 * components/dashboard/AlertsManager.tsx
 *
 * Task 8: market + mortgage-rate alerts, plus historical scenario
 * comparison. Alerts are deliberately pull-based: this panel just
 * displays each alert's live is_triggered status from GET /alerts
 * (routes/alerts.py), computed against already-synced data. There is no
 * email/push notification anywhere here; see schema/017_alert_preferences.sql
 * for why that's out of scope for this task.
 *
 * The scenario-history section needs no new backend endpoint: it reuses
 * the existing useDecisionJournal data (already fetched for the Portfolio
 * tab's per-row evaluation count) and simply groups it by scenario_type so
 * the user can see how a verdict changed across repeated real evaluations
 * over time ("historical scenario comparison" + "property re-evaluation"
 * are otherwise already fully supported: every run of the existing Run
 * Evaluation tab inserts a new evaluation_scenarios/decision_journal row,
 * it never overwrites one).
 */

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
import type { Alert } from "../../lib/api/client";
import { useAlerts, useDecisionJournal } from "../../lib/api/hooks";
import { useAssumptions } from "./AssumptionsContext";
import { HAS_DATA_SERVICE, INPUT_STYLE, NothingYet, Panel, PrimaryButton, SectionTitle, SelectField, SourceNote, Text, TextAction, ViewHeader, cannotLoad, explainFailure } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

const SCENARIO_LABELS: Record<string, string> = {
  renovation_roi: "Renovation ROI",
  sell_vs_rent: "Sell vs. rent",
  rent_vs_buy: "Rent vs. buy",
  refinance: "Refinance",
};

function describeAlert(alert: Alert, propertyAddress: string | undefined): string {
  if (alert.alert_type === "mortgage_rate") {
    const verb = alert.direction === "at_or_below" ? "falls to or below" : "rises to or above";
    return `Notify when the 30-year fixed rate ${verb} ${alert.target_rate_pct}%`;
  }
  const what = alert.alert_type === "price_change" ? "value" : "rent estimate";
  const address = propertyAddress ?? "this property";
  return `Notify when ${address}'s ${what} moves by ${alert.threshold_pct}% or more`;
}

function AlertRow({ alert, propertyAddress, onRemove }: { alert: Alert; propertyAddress: string | undefined; onRemove: (id: string) => void }) {
  return (
    <li className="flex items-center justify-between gap-6 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div>
        <Text tone="ink">{describeAlert(alert, propertyAddress)}</Text>
        {alert.is_triggered && (
          <span className="mt-1 inline-block rounded-sm px-2 py-0.5 text-[13px] font-semibold" style={{ backgroundColor: COLORS.goldSoft, color: COLORS.gold, fontFamily: FONT_FAMILY.body }}>
            Triggered{alert.current_value !== null ? `, now ${alert.current_value}${alert.alert_type === "mortgage_rate" ? "%" : "% change"}` : ""}
          </span>
        )}
      </div>
      <TextAction onClick={() => onRemove(alert.id)} muted className="shrink-0">Remove</TextAction>
    </li>
  );
}

/** A number with its unit in one row with the words that complete the sentence. */
function Threshold({ label, value, step, unit, onChange }: { label: string; value: string; step: number; unit: string; onChange: (v: string) => void }) {
  return (
    <label className="ws-field">
      <span className="mb-1.5 block text-[13px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label}</span>
      <span className="flex items-center gap-2.5">
        <input
          type="number" min={0.1} step={step} value={value} inputMode="decimal"
          onChange={(e) => onChange(e.target.value)}
          className="ws-input w-24 border px-3"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
        />
        <span className="text-[15px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{unit}</span>
      </span>
    </label>
  );
}

function AlertsSection({ tier }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const { alerts, isLoading, error, addPropertyAlert, addMortgageRateAlert, removeAlert } = useAlerts();
  const [propertyThreshold, setPropertyThreshold] = useState("3");
  const [propertyAlertType, setPropertyAlertType] = useState<"price_change" | "rent_change">("price_change");
  const [rateTarget, setRateTarget] = useState("6.0");
  const [rateDirection, setRateDirection] = useState<"at_or_below" | "at_or_above">("at_or_below");
  const [formError, setFormError] = useState<string | null>(null);

  const propertyId = connectedProperty.propertyId;
  const propertyAddress = connectedProperty.property
    ? `${connectedProperty.property.address_line1}, ${connectedProperty.property.city}`
    : undefined;

  const handleAddPropertyAlert = async () => {
    if (!propertyId) return;
    setFormError(null);
    try {
      await addPropertyAlert(propertyId, propertyAlertType, parseFloat(propertyThreshold));
    } catch (err) {
      setFormError(explainFailure(err, "Could not create the alert."));
    }
  };

  const handleAddRateAlert = async () => {
    setFormError(null);
    try {
      await addMortgageRateAlert(parseFloat(rateTarget), rateDirection);
    } catch (err) {
      setFormError(explainFailure(err, "Could not create the alert."));
    }
  };

  return (
    <section className="flex flex-col gap-8" aria-label="Alerts">
      <ViewHeader title="Watch the numbers that change your answer">
        {HAS_DATA_SERVICE
          ? "Checked every time you open this tab against your property's synced data. No emails or push notifications yet, just an honest status here."
          : "Planned. Alerts will check your property's synced data and today's mortgage rate. This version has no live data, so nothing is watched yet."}
      </ViewHeader>

      <fieldset disabled={!HAS_DATA_SERVICE} aria-label="New alert" className="grid min-w-0 items-start gap-5 md:grid-cols-2">
        <Panel>
          <SectionTitle>Your connected property</SectionTitle>
          {propertyId ? (
            <div className="flex flex-col items-start gap-4">
              <SelectField
                className="w-full"
                label="Notify about"
                value={propertyAlertType}
                onChange={setPropertyAlertType}
                options={[{ value: "price_change", label: "Value change" }, { value: "rent_change", label: "Rent estimate change" }]}
              />
              <Threshold label="When it moves by" value={propertyThreshold} step={0.1} unit="% or more" onChange={setPropertyThreshold} />
              <PrimaryButton onClick={handleAddPropertyAlert}>Add alert</PrimaryButton>
            </div>
          ) : (
            <Text>{HAS_DATA_SERVICE ? "Connect a property on the Overview tab first." : "Will need a connected property, which this version can't look up yet."}</Text>
          )}
        </Panel>

        <Panel>
          <SectionTitle>Mortgage rate</SectionTitle>
          <div className="flex flex-col items-start gap-4">
            <SelectField
              className="w-full"
              label="When the 30-year fixed rate"
              value={rateDirection}
              onChange={setRateDirection}
              options={[{ value: "at_or_below", label: "Falls to or below" }, { value: "at_or_above", label: "Rises to or above" }]}
            />
            <Threshold label="Target rate" value={rateTarget} step={0.125} unit="%" onChange={setRateTarget} />
            <PrimaryButton onClick={handleAddRateAlert} disabled={!HAS_DATA_SERVICE}>
              {HAS_DATA_SERVICE ? "Add alert" : "Not available yet"}
            </PrimaryButton>
          </div>
        </Panel>
      </fieldset>

      {formError && (
        <p role="alert" className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{formError}</p>
      )}

      <div>
        <SectionTitle className="mb-1">Your alerts</SectionTitle>
        {isLoading && !error ? (
          <Text>Loading your alerts…</Text>
        ) : error || !alerts ? (
          <Text tone="ink">{cannotLoad("your alerts", error)}</Text>
        ) : alerts.length === 0 ? (
          <Text>No alerts set up yet.</Text>
        ) : (
          <ul>
            {alerts.map((alert) => (
              <AlertRow key={alert.id} alert={alert} propertyAddress={propertyAddress} onRemove={removeAlert} />
            ))}
          </ul>
        )}
        {HAS_DATA_SERVICE && tier === "pro" && (
          <div className="mt-3">
            <SourceNote>Available on every plan. Alerts are not a Max-only feature.</SourceNote>
          </div>
        )}
      </div>
    </section>
  );
}

function ScenarioHistorySection() {
  const { connectedProperty } = useAssumptions();
  const { entries, isLoading, error } = useDecisionJournal(connectedProperty.propertyId ?? undefined);

  const grouped = (entries ?? []).reduce<Record<string, typeof entries>>((acc, entry) => {
    const key = entry.scenario_type;
    acc[key] = [...(acc[key] ?? []), entry];
    return acc;
  }, {});

  return (
    <section className="flex flex-col gap-6" aria-labelledby="scenario-history">
      <div>
        <SectionTitle id="scenario-history" size="lg" className="mb-2">Scenario history</SectionTitle>
        <Text>
          {HAS_DATA_SERVICE
            ? "Every evaluation you've run for this property, grouped by scenario so you can compare how the verdict changed as the data changed. Re-run any scenario under Scenarios, Property evaluation any time. It never overwrites a past result."
            : "Planned. Each evaluation of a connected property will be kept here, grouped by scenario, so you can compare how the verdict changed as the data changed."}
        </Text>
      </div>
      {!connectedProperty.propertyId ? (
        <NothingYet>{HAS_DATA_SERVICE ? "Connect a property on the Overview tab to see its scenario history." : "No history yet. This version can't connect a property or save an evaluation."}</NothingYet>
      ) : isLoading && !error ? (
        <Text>Loading…</Text>
      ) : error ? (
        <NothingYet>{cannotLoad("your evaluation history", error)}</NothingYet>
      ) : Object.keys(grouped).length === 0 ? (
        <NothingYet>No evaluations run on this property yet.</NothingYet>
      ) : (
        Object.entries(grouped).map(([scenarioType, scenarioEntries]) => (
          <div key={scenarioType}>
            <SectionTitle className="mb-1">{SCENARIO_LABELS[scenarioType] ?? scenarioType}</SectionTitle>
            {(scenarioEntries ?? []).length < 2 && (
              <SourceNote>Only one evaluation so far. Re-run this scenario later to build a comparison.</SourceNote>
            )}
            <ul>
              {(scenarioEntries ?? []).map((entry) => (
                <li key={entry.id} className="grid gap-x-6 gap-y-0.5 py-3 text-[15px] sm:grid-cols-[7rem_minmax(0,1fr)_auto]" style={{ borderBottom: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body }}>
                  <span style={{ color: COLORS.inkMuted }}>{new Date(entry.shown_at).toLocaleDateString()}</span>
                  <span style={{ color: COLORS.ink }}>{entry.card_verdict_line}</span>
                  <span className="font-semibold sm:text-right" style={{ color: COLORS.ink }}>{entry.card_number_line}</span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

export default function AlertsManager(props: PanelProps) {
  return (
    <div className="flex flex-col gap-16">
      <AlertsSection {...props} />
      <ScenarioHistorySection />
    </div>
  );
}
