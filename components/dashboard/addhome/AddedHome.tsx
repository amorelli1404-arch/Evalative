"use client";

/**
 * components/dashboard/addhome/AddedHome.tsx
 *
 * After an address was looked up: what was found, then the figures the
 * agent has. It stands where the address was typed and goes when they are saved
 * or put off; All properties keeps the same form.
 */

import { useConnectedProperty } from "../AssumptionsContext";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import AddressFirst from "./AddressFirst";
import HomeNumbers from "./HomeNumbers";

const NumbersTitle = () => <h3 className="pt-5" style={{ ...TYPE.subTitle, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>Now add your figures</h3>;

interface AddedHomeProps {
  onClosed?: (message: string) => void;
  /** Where the analysis is another page. */
  onOpenAnalysis?: () => void;
  /** The page has a main button of its own. */
  isQuiet?: boolean;
}

export default function AddedHome({ onClosed, onOpenAnalysis, isQuiet = false }: AddedHomeProps) {
  const { propertyId, property, addedId, closeAdded } = useConnectedProperty();
  if (addedId === null || addedId !== propertyId) return null;
  const close = (message: string) => {
    closeAdded();
    onClosed?.(message);
  };
  return (
    <section aria-label="The property you added" className="ws-panel no-print p-4 md:p-5">
      <AddressFirst isQuiet={isQuiet} whileAsking={<p><TextAction onClick={() => close("You can add a property at any time under All properties.")}>Not now</TextAction></p>}>
        {property && (
          <>
            <NumbersTitle />
            <HomeNumbers key={property.id} property={property} isQuiet={isQuiet} onSaved={() => close("Your figures are saved.")}>
              {onOpenAnalysis && <SecondaryButton size="md" onClick={() => { closeAdded(); onOpenAnalysis(); }}>Open the analysis</SecondaryButton>}
              <TextAction onClick={() => close("You can add your figures at any time under All properties.")}>Not now</TextAction>
            </HomeNumbers>
          </>
        )}
      </AddressFirst>
    </section>
  );
}
