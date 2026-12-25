"use client";

/**
 * components/dashboard/addhome/AddedHome.tsx
 *
 * After an address was looked up: what was found, then the reader's own
 * numbers. It stands where the address was typed and goes when they are saved
 * or put off; My Properties keeps the same form.
 */

import { useConnectedProperty } from "../AssumptionsContext";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import AddressFirst from "./AddressFirst";
import HomeNumbers from "./HomeNumbers";

const NumbersTitle = () => <h3 className="pt-5" style={{ ...TYPE.subTitle, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>Now add your numbers</h3>;

export default function AddedHome({ onClosed }: { onClosed?: (message: string) => void }) {
  const { propertyId, property, addedId, closeAdded } = useConnectedProperty();
  if (addedId === null || addedId !== propertyId) return null;
  const close = (message: string) => {
    closeAdded();
    onClosed?.(message);
  };
  return (
    <section aria-label="The home you added" className="ws-panel no-print p-4 md:p-5">
      <AddressFirst whileAsking={<p><TextAction onClick={() => close("You can add a home at any time under My Properties.")}>Not now</TextAction></p>}>
        {property && (
          <>
            <NumbersTitle />
            <HomeNumbers key={property.id} property={property} onSaved={() => close("Your numbers are saved.")}>
              <TextAction onClick={() => close("You can add your numbers at any time under My Properties.")}>Not now</TextAction>
            </HomeNumbers>
          </>
        )}
      </AddressFirst>
    </section>
  );
}
