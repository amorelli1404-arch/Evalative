"use client";

/**
 * components/dashboard/ConnectPropertyCard.tsx
 *
 * The address form that connects a real property (POST /properties, then
 * polls data_sync_status via AssumptionsContext). Moved out of the old
 * Overview unchanged in behaviour: same validation, same connect/disconnect
 * calls, restyled as a slim strip inside the property header. In a build
 * without a data service the form is shown, but says that it is not connected
 * yet and takes no address: it would only end in an error.
 */

import { useState } from "react";
import type { CreatePropertyInput } from "../../lib/api/client";
import type { ConnectedPropertyValue } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { HAS_DATA_SERVICE, INPUT_STYLE, PrimaryButton, SectionTitle } from "./ui";

const US_STATE_PATTERN = /^[A-Za-z]{2}$/;
const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

function validate(addressLine1: string, city: string, state: string, zipCode: string): string | null {
  if (!addressLine1.trim() || !city.trim()) return "Enter a street address and city.";
  if (!US_STATE_PATTERN.test(state.trim())) return "State should be a 2-letter code, e.g. CA.";
  if (!ZIP_PATTERN.test(zipCode.trim())) return "Enter a valid ZIP code.";
  return null;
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
      state: state.trim().toUpperCase(),
      zip_code: zipCode.trim(),
    };
    void connect(input);
  };

  const inputClass = "ws-input w-full px-3 border";
  const inputStyle = { ...INPUT_STYLE, fontFamily: FONT_FAMILY.body };
  const message = formError || connectError;

  return (
    <div id="connect-property" tabIndex={-1} className="no-print">
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-2">
        <SectionTitle size="lg" className="">Analyze a real property</SectionTitle>
        {!HAS_DATA_SERVICE && <span className="ws-tag">Not connected yet</span>}
      </div>
      <p className="text-[15px] leading-relaxed mb-5 max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {HAS_DATA_SERVICE
          ? "Enter an address to sync its automated valuation, size, comparable listings and today's mortgage rate. Until then"
          : "This version can't look up addresses yet. Once it can, an address entered here will sync its automated valuation, size, comparable listings and today's mortgage rate. Until then"}{" "}
        every figure in this workspace runs on a clearly labeled sample property.
      </p>
      <form onSubmit={handleSubmit} aria-label="Connect a property">
        <fieldset disabled={!HAS_DATA_SERVICE} className="grid min-w-0 grid-cols-6 gap-3">
          <input
            value={addressLine1}
            onChange={(e) => setAddressLine1(e.target.value)}
            placeholder="Street address"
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
          <input
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="State"
            aria-label="State"
            maxLength={2}
            autoComplete="address-level1"
            className={`${inputClass} col-span-3 sm:col-span-1`}
            style={inputStyle}
          />
          <input
            value={zipCode}
            onChange={(e) => setZipCode(e.target.value)}
            placeholder="ZIP"
            aria-label="ZIP code"
            autoComplete="postal-code"
            className={`${inputClass} col-span-3 sm:col-span-2 md:col-span-1`}
            style={inputStyle}
          />
          <div className="col-span-6 flex flex-wrap items-center gap-x-5 gap-y-3 mt-2">
            <PrimaryButton type="submit" disabled={isConnecting}>
              {isConnecting ? "Connecting…" : "Connect property"}
            </PrimaryButton>
            {message && (
              <span role="alert" className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
                {message}
              </span>
            )}
          </div>
        </fieldset>
      </form>
    </div>
  );
}
