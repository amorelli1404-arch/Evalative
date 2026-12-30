"use client";

/** components/dashboard/clients/BuyerFields.tsx: what a buyer is looking for, which new listings in the imported files are compared with (lib/buyerSearch.ts). */

import { EMPTY_SEARCH, type BuyerSearch } from "../../../lib/buyerSearch";
import { PROPERTY_TYPES, PROPERTY_TYPE_KEYS, asPropertyType } from "../../../lib/propertyTypes";
import { SelectField, TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";

const ROOMS = [1, 2, 3, 4, 5, 6].map((count) => ({ value: String(count), label: `${count} or more` }));
const TYPES = PROPERTY_TYPE_KEYS.map((value) => ({ value, label: PROPERTY_TYPES[value] }));
const MAX_DIGITS = 9;

const digitsOf = (text: string): number | null => { const digits = text.replace(/\D/g, "").slice(0, MAX_DIGITS); return digits === "" ? null : Number(digits) || null; };
const shown = (value: number | null): string => (value === null ? "" : String(value));

interface BuyerFieldsProps {
  search: BuyerSearch | null;
  onChange: (search: BuyerSearch) => void;
  error?: string;
}

export default function BuyerFields({ search, onChange, error }: BuyerFieldsProps) {
  const now = search ?? EMPTY_SEARCH;
  const set = (change: Partial<BuyerSearch>) => onChange({ ...now, ...change });
  return (
    <fieldset className="min-w-0">
      <legend style={{ ...TYPE.subTitle, color: COLORS.ink }}>What they are looking for (optional)</legend>
      <p className="mb-4 mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>New listings in your imported files that match appear under Opportunities.</p>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <TextField label="Areas" value={now.areas} onChange={(areas) => set({ areas })} hint="ZIP codes or towns, with a comma between them." />
        <SelectField label="Property type" value={now.propertyType ?? ""} onChange={(value) => set({ propertyType: asPropertyType(value) })} options={TYPES} emptyLabel="Any" />
        <TextField label="Lowest price ($)" value={shown(now.minPrice)} onChange={(text) => set({ minPrice: digitsOf(text) })} inputMode="numeric" error={error} />
        <TextField label="Highest price ($)" value={shown(now.maxPrice)} onChange={(text) => set({ maxPrice: digitsOf(text) })} inputMode="numeric" />
        <SelectField label="Bedrooms" value={shown(now.bedrooms)} onChange={(value) => set({ bedrooms: digitsOf(value) })} options={ROOMS} emptyLabel="Any" />
        <SelectField label="Bathrooms" value={shown(now.bathrooms)} onChange={(value) => set({ bathrooms: digitsOf(value) })} options={ROOMS} emptyLabel="Any" />
      </div>
    </fieldset>
  );
}
