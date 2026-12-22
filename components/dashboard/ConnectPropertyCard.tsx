"use client";

/**
 * components/dashboard/ConnectPropertyCard.tsx
 *
 * The address form that connects a real property (POST /properties, then
 * polls data_sync_status via AssumptionsContext). Moved out of the old
 * Overview unchanged in behaviour: same validation, same connect/disconnect
 * calls -- restyled as a slim strip inside the property header.
 */

import { useState } from "react";
import { STATE_CODES, STATE_TRADE_WAGES, isStateCode } from "../../lib/kitchenRenovation/stateLabor";
import type { CreatePropertyInput } from "../../lib/api/client";
import type { ConnectedPropertyValue } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, INPUT_STYLE, PrimaryButton } from "./ui";

const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

function validate(addressLine1: string, city: string, state: string, zipCode: string): string | null {
  if (!addressLine1.trim() || !city.trim()) return "Enter a street address and city.";
  if (!isStateCode(state)) return "Choose a state.";
  if (!ZIP_PATTERN.test(zipCode.trim())) return "Enter a valid ZIP code.";
  return null;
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

  const inputClass = "ws-input w-full px-3 py-2.5 text-sm border";
  const inputStyle = { ...INPUT_STYLE, fontFamily: FONT_FAMILY.body };
  const message = formError || connectError;

  return (
    <div className="no-print">
      <Eyebrow className="mb-1">Analyze a real property</Eyebrow>
      <p className="text-sm mb-4 max-w-xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Enter an address to sync its automated valuation, size, comparable listings and today&apos;s mortgage rate.
        {connectedProperty.propertyId === null && " Until then every figure in this workspace runs on a clearly-labelled sample property."}
      </p>
      <form onSubmit={handleSubmit} className="grid grid-cols-6 gap-2" aria-label="Connect a property">
        <input
          value={addressLine1}
          onChange={(e) => setAddressLine1(e.target.value)}
          placeholder="Street address"
          id={ADDRESS_INPUT_ID}
          aria-label="Street address"
          autoComplete="address-line1"
          className={`${inputClass} col-span-6 md:col-span-3`}
          style={inputStyle}
        />
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          aria-label="City"
          autoComplete="address-level2"
          className={`${inputClass} col-span-6 sm:col-span-3 md:col-span-1`}
          style={inputStyle}
        />
        <select
          value={state}
          onChange={(e) => setState(e.target.value)}
          aria-label="State"
          autoComplete="address-level1"
          className={`${inputClass} col-span-3 sm:col-span-1`}
          style={inputStyle}
        >
          <option value="">State</option>
          {STATE_CODES.map((code) => <option key={code} value={code}>{STATE_TRADE_WAGES[code].name}</option>)}
        </select>
        <input
          value={zipCode}
          onChange={(e) => setZipCode(e.target.value)}
          placeholder="ZIP"
          aria-label="ZIP code"
          autoComplete="postal-code"
          className={`${inputClass} col-span-3 sm:col-span-2 md:col-span-1`}
          style={inputStyle}
        />
        <div className="col-span-6 flex flex-wrap items-center gap-4 mt-1">
          <PrimaryButton type="submit" disabled={isConnecting}>
            {isConnecting ? "Connecting…" : "Connect property"}
          </PrimaryButton>
          {message && (
            <span role="alert" className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
              {message}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
