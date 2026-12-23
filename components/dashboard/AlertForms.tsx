"use client";

/**
 * components/dashboard/AlertForms.tsx
 *
 * The two forms that add an alert: a change in the open property's value or
 * rent, and a mortgage rate. AlertsManager sends what they return and shows
 * what went wrong.
 */

import { useState, type FormEvent, type ReactNode } from "react";
import { Card, SecondaryButton } from "./cards";
import { COLORS, TYPE } from "./theme";
import { INPUT_STYLE } from "./ui";
import { useWorkspace } from "./workspace/WorkspaceProvider";

// The backend's own limits.
const MAX_CHANGE_PERCENT = 100;
const MAX_RATE_PERCENT = 25;

const FIELD_CLASS = "ws-input w-full h-11 px-3 border";
const FIELD_STYLE = { ...INPUT_STYLE, ...TYPE.body } as const;

/** The number typed, or null when it is empty, not a number, or outside 0 to `max`. */
function readPercent(text: string, max: number): number | null {
  const value = Number(text);
  return text.trim() !== "" && Number.isFinite(value) && value > 0 && value <= max ? value : null;
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</span>
      {children}
    </label>
  );
}

function PercentField({ label, value, step, onChange }: { label: string; value: string; step: number; onChange: (value: string) => void }) {
  return (
    <Labeled label={label}>
      <input type="number" min={0.1} step={step} value={value} onChange={(event) => onChange(event.target.value)} className={FIELD_CLASS} style={FIELD_STYLE} />
    </Labeled>
  );
}

interface FormFrameProps {
  isSaving: boolean;
  onSubmit: () => void;
  children: ReactNode;
}

function FormFrame({ isSaving, onSubmit, children }: FormFrameProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    // The limits are explained beside the form in words, so the browser's own bubble stays out of the way.
    <form noValidate onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {children}
      <div className="sm:col-span-2"><SecondaryButton type="submit" size="md" disabled={isSaving}>Add alert</SecondaryButton></div>
    </form>
  );
}

export type PropertyAlertType = "price_change" | "rent_change";
export type RateDirection = "at_or_below" | "at_or_above";

interface AddPropertyAlertProps {
  isConnected: boolean;
  address: string | undefined;
  isSaving: boolean;
  onInvalid: (message: string) => void;
  onAdd: (type: PropertyAlertType, thresholdPercent: number) => void;
}

export function AddPropertyAlert({ isConnected, address, isSaving, onInvalid, onAdd }: AddPropertyAlertProps) {
  const { canConnect } = useWorkspace();
  const [type, setType] = useState<PropertyAlertType>("price_change");
  const [threshold, setThreshold] = useState("3");
  const submit = () => {
    const value = readPercent(threshold, MAX_CHANGE_PERCENT);
    if (value === null) return onInvalid(`Enter a change between 0.1% and ${MAX_CHANGE_PERCENT}%.`);
    onAdd(type, value);
  };
  return (
    <Card titleId="add-market-alert-title" title="Market alert for your connected property" description={isConnected ? address : undefined}>
      {isConnected ? (
        <FormFrame isSaving={isSaving} onSubmit={submit}>
          <Labeled label="What to watch">
            <select value={type} onChange={(event) => setType(event.target.value as PropertyAlertType)} className={FIELD_CLASS} style={FIELD_STYLE}>
              <option value="price_change">Value change</option>
              <option value="rent_change">Rent estimate change</option>
            </select>
          </Labeled>
          <PercentField label="Change, % or more" step={0.1} value={threshold} onChange={setThreshold} />
        </FormFrame>
      ) : (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{canConnect ? "Connect a property first, under My Properties." : "Market alerts follow a home added by address."}</p>
      )}
    </Card>
  );
}

interface AddRateAlertProps {
  isSaving: boolean;
  onInvalid: (message: string) => void;
  onAdd: (targetPercent: number, direction: RateDirection) => void;
}

export function AddRateAlert({ isSaving, onInvalid, onAdd }: AddRateAlertProps) {
  const [direction, setDirection] = useState<RateDirection>("at_or_below");
  const [target, setTarget] = useState("6.0");
  const submit = () => {
    const value = readPercent(target, MAX_RATE_PERCENT);
    if (value === null) return onInvalid(`Enter a mortgage rate between 0.1% and ${MAX_RATE_PERCENT}%.`);
    onAdd(value, direction);
  };
  return (
    <Card titleId="add-rate-alert-title" title="Mortgage-rate alert" description="The 30yr fixed rate.">
      <FormFrame isSaving={isSaving} onSubmit={submit}>
        <Labeled label="When the rate">
          <select value={direction} onChange={(event) => setDirection(event.target.value as RateDirection)} className={FIELD_CLASS} style={FIELD_STYLE}>
            <option value="at_or_below">Falls to or below</option>
            <option value="at_or_above">Rises to or above</option>
          </select>
        </Labeled>
        <PercentField label="Target rate, %" step={0.125} value={target} onChange={setTarget} />
      </FormFrame>
    </Card>
  );
}
