"use client";

/**
 * components/dashboard/ConnectPropertyCard.tsx
 *
 * Looks a property up by its address: one box to type or paste it in, read by
 * lib/addressLine.ts. When a part is missing or had to be guessed, the parts
 * are shown to be checked instead, because every lookup counts. The lookup
 * itself is AssumptionsContext's `connect` (POST /properties).
 */

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Property } from "../../lib/api/client";
import { addressErrors, joinAddress, splitAddress, type AddressParts } from "../../lib/addressLine";
import { STATE_CODES, STATE_TRADE_WAGES } from "../../lib/kitchenRenovation/stateLabor";
import type { ConnectedPropertyValue } from "./AssumptionsContext";
import { SecondaryButton } from "./cards";
import { openFoldsAt } from "./Fold";
import { SelectField, TextField } from "./personal/fields";
import { COLORS, TYPE } from "./theme";
import { PrimaryButton, TextAction } from "./ui";

/** The box is found through the form around it: its own id belongs to its label. */
export const ADDRESS_FORM_ID = "add-home-by-address";
/** Around the form for a property typed in by hand (MyProperties), the only one where addresses cannot be looked up. */
export const BY_HAND_FORM_ID = "add-property-by-hand";
const ADDRESS_FORM_WAIT_MS = 2000;
const STATE_OPTIONS = STATE_CODES.map((code) => ({ value: code, label: STATE_TRADE_WAGES[code].name }));
const CHECK_PARTS = "Check each part and fill in what is missing.";
const CHECK_GUESS = "Is this right? Check the street and the city, then press Analyze a property.";
const NOTHING_FOUND = "We found no data for this address. Check it and try again.";
const partsOf = ({ address_line1, city, state, zip_code }: Property): AddressParts => ({ street: address_line1, city, state, zip: zip_code });

const firstField = (formId: string): HTMLInputElement | null => document.getElementById(formId)?.querySelector("input") ?? null;

/** Puts the cursor in the address form, or without one in the typed-in form, once it is on the page; the view holding it may still be loading. */
export function focusAddressForm(): void {
  const deadline = window.performance.now() + ADDRESS_FORM_WAIT_MS;
  const attempt = () => {
    const field = firstField(ADDRESS_FORM_ID) ?? firstField(BY_HAND_FORM_ID);
    if (field) {
      openFoldsAt(field);
      field.focus();
    } else if (window.performance.now() < deadline) window.requestAnimationFrame(attempt);
  };
  // After the frame that opens the view, which moves focus itself.
  window.requestAnimationFrame(attempt);
}

interface PartFieldsProps {
  parts: AddressParts;
  errors: Partial<Record<keyof AddressParts, string>>;
  onChange: (change: Partial<AddressParts>) => void;
}

function PartFields({ parts, errors, onChange }: PartFieldsProps) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
      <TextField label="Street address" value={parts.street} onChange={(street) => onChange({ street })} error={errors.street} autoComplete="address-line1" />
      <TextField label="City" value={parts.city} onChange={(city) => onChange({ city })} error={errors.city} autoComplete="address-level2" />
      <SelectField label="State" value={parts.state} onChange={(state) => onChange({ state })} error={errors.state} options={STATE_OPTIONS} emptyLabel="Choose" />
      <TextField label="ZIP code" value={parts.zip} onChange={(zip) => onChange({ zip })} error={errors.zip} inputMode="numeric" autoComplete="postal-code" />
    </div>
  );
}

interface ConnectPropertyCardProps {
  title?: string;
  connectedProperty: ConnectedPropertyValue;
  /** A property nothing was found for: the form starts from its address, to be corrected. */
  failed?: Property | null;
  onFound?: () => void;
  /** The page has a main button of its own. */
  isQuiet?: boolean;
}

export default function ConnectPropertyCard({ connectedProperty, title = "Analyze a property", failed = null, onFound, isQuiet = false }: ConnectPropertyCardProps) {
  const { isConnecting, connectError, connect } = connectedProperty;
  const formRef = useRef<HTMLFormElement>(null);
  const [line, setLine] = useState("");
  /** Shown instead of the one box once the address could not be read whole. */
  const [parts, setParts] = useState<AddressParts | null>(() => failed && partsOf(failed));
  const [error, setError] = useState<string | null>(() => failed && (failed.last_sync_error ?? NOTHING_FOUND));
  const [isGuess, setIsGuess] = useState(false);

  const focusFirst = (selector: string) => window.requestAnimationFrame(() => (formRef.current?.querySelector<HTMLElement>(selector) ?? formRef.current?.querySelector<HTMLElement>("input"))?.focus());

  // Standing in for the form the address was typed in, which took the reader's place with it.
  const hasFailed = failed !== null;
  useEffect(() => {
    if (hasFailed && document.activeElement === document.body) formRef.current?.querySelector("input")?.focus();
  }, [hasFailed]);

  const lookUp = async ({ street, city, state, zip }: AddressParts) => {
    setError(null);
    setIsGuess(false);
    const added = await connect({ address_line1: street.trim(), city: city.trim(), state, zip_code: zip.trim() });
    if (added === null) return focusFirst("input");
    if (added.data_sync_status === "failed") {
      setError(added.last_sync_error ?? NOTHING_FOUND);
      return focusFirst("input");
    }
    setLine("");
    setParts(null);
    onFound?.();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isConnecting) return;
    if (parts === null) {
      if (line.trim() === "") {
        setError("Enter the address.");
        return focusFirst("input");
      }
      const read = splitAddress(line);
      if (read.isComplete) return void lookUp(read.parts);
      const isWhole = Object.keys(addressErrors(read.parts)).length === 0;
      setParts(read.parts);
      setIsGuess(isWhole);
      setError(isWhole ? null : CHECK_PARTS);
      return focusFirst('[aria-invalid="true"]');
    }
    if (Object.keys(addressErrors(parts)).length > 0) {
      setError(CHECK_PARTS);
      return focusFirst('[aria-invalid="true"]');
    }
    void lookUp(parts);
  };

  const backToOneLine = () => {
    setLine(joinAddress(parts ?? { street: "", city: "", state: "", zip: "" }));
    setParts(null);
    setIsGuess(false);
    setError(null);
    focusFirst("input");
  };

  const buttonLabel = isConnecting ? "Looking it up" : "Analyze a property";
  const message = isConnecting ? null : error ?? connectError;

  return (
    <div className="no-print">
      <h3 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</h3>
      <p className="mt-1 mb-4 max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        The lookup brings in the estimated value, the estimated rent, the size and comparable listings. Then you can add your own figures.
      </p>
      <form ref={formRef} id={ADDRESS_FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4" aria-label="Look up a property by its address">
        {parts === null ? (
          <div className="max-w-2xl">
            <TextField label="Address" value={line} onChange={setLine} error={message ?? undefined} isErrorAlert autoComplete="street-address" hint="Street, city, state and ZIP code. For example: 123 Main St, Austin, TX 78701" />
          </div>
        ) : (
          <PartFields parts={parts} errors={error === null ? {} : addressErrors(parts)} onChange={(change) => setParts({ ...parts, ...change })} />
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {isQuiet ? <SecondaryButton type="submit" size="md" isBusy={isConnecting}>{buttonLabel}</SecondaryButton> : <PrimaryButton type="submit" isBusy={isConnecting}>{buttonLabel}</PrimaryButton>}
          {parts !== null && !isConnecting && <TextAction onClick={backToOneLine}>Type it on one line</TextAction>}
          <span role="status" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{isConnecting ? "Looking up the property. This can take up to a minute." : isGuess && CHECK_GUESS}</span>
          {message && parts !== null && <span role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{message}</span>}
        </div>
      </form>
    </div>
  );
}
