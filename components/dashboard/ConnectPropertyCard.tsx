"use client";

/**
 * components/dashboard/ConnectPropertyCard.tsx
 *
 * The address form that connects a real property (POST /properties, then
 * polls data_sync_status via AssumptionsContext). Moved out of the old
 * Overview unchanged in behaviour: same validation, same connect/disconnect
 * calls -- restyled as a slim strip inside the property header.
 */

import { useState, type ReactNode } from "react";
import { STATE_CODES, STATE_TRADE_WAGES, isStateCode } from "../../lib/kitchenRenovation/stateLabor";
import type { CreatePropertyInput } from "../../lib/api/client";
import type { ConnectedPropertyValue } from "./AssumptionsContext";
import { COLORS, TYPE } from "./theme";
import { INPUT_STYLE, PrimaryButton } from "./ui";

const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

function validate(addressLine1: string, city: string, state: string, zipCode: string): string | null {
  if (!addressLine1.trim() || !city.trim()) return "Enter a street address and city.";
  if (!isStateCode(state)) return "Choose a state.";
  if (!ZIP_PATTERN.test(zipCode.trim())) return "Enter a valid ZIP code.";
  return null;
}

const INPUT_CLASS = "ws-input w-full px-3 h-11 text-[16px] border";

function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block min-w-0 ${className ?? ""}`}>
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</span>
      {children}
    </label>
  );
}

/** For links elsewhere on the page that lead to this form. */
export const ADDRESS_INPUT_ID = "connect-property-address";
const ADDRESS_FORM_WAIT_MS = 2000;

/** Puts the cursor in the address form once it is on the page; the view holding it may still be loading. */
export function focusAddressForm(): void {
  const deadline = window.performance.now() + ADDRESS_FORM_WAIT_MS;
  const attempt = () => {
    const field = document.getElementById(ADDRESS_INPUT_ID);
    if (field) field.focus();
    else if (window.performance.now() < deadline) window.requestAnimationFrame(attempt);
  };
  // After the frame that opens the view, which moves focus itself.
  window.requestAnimationFrame(attempt);
}

export default function ConnectPropertyCard({ connectedProperty }: { connectedProperty: ConnectedPropertyValue }) {
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { isConnecting, connectError, connect } = connectedProperty;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate(addressLine1, city, state, zipCode);
    setFormError(error);
    if (error) return;
    const input: CreatePropertyInput = {
      address_line1: addressLine1.trim(),
      city: city.trim(),
      state,
      zip_code: zipCode.trim(),
    };
    void connect(input);
  };

  const message = formError || connectError;
  const isSampleOpen = connectedProperty.propertyId === null;

  return (
    <div className="no-print">
      <h3 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Analyze a real property</h3>
      <p className="mt-1 mb-4 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        Enter an address to load its computer estimate, size, similar listings and the latest average mortgage rate.
        {isSampleOpen && " Until then every figure in this workspace runs on a clearly labeled sample property."}
      </p>
      <form onSubmit={handleSubmit} className="grid grid-cols-2 md:grid-cols-12 items-end gap-3" aria-label="Connect a property">
        <Field label="Street address" className="col-span-2 md:col-span-5">
          <input value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} id={ADDRESS_INPUT_ID} autoComplete="address-line1" className={INPUT_CLASS} style={INPUT_STYLE} />
        </Field>
        <Field label="City" className="col-span-2 md:col-span-3">
          <input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" className={INPUT_CLASS} style={INPUT_STYLE} />
        </Field>
        <Field label="State" className="md:col-span-2">
          <select value={state} onChange={(e) => setState(e.target.value)} autoComplete="address-level1" className={INPUT_CLASS} style={INPUT_STYLE}>
            <option value="">Choose</option>
            {STATE_CODES.map((code) => <option key={code} value={code}>{STATE_TRADE_WAGES[code].name}</option>)}
          </select>
        </Field>
        <Field label="ZIP code" className="md:col-span-2">
          <input value={zipCode} onChange={(e) => setZipCode(e.target.value)} inputMode="numeric" autoComplete="postal-code" className={INPUT_CLASS} style={INPUT_STYLE} />
        </Field>
        <div className="col-span-2 md:col-span-12 flex flex-wrap items-center gap-x-4 gap-y-2">
          <PrimaryButton type="submit" isBusy={isConnecting}>
            {isConnecting ? "Connecting…" : "Connect property"}
          </PrimaryButton>
          {isConnecting && <span role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Looking up the home. This can take up to a minute.</span>}
          {message && !isConnecting && <span role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{message}</span>}
        </div>
      </form>
    </div>
  );
}
