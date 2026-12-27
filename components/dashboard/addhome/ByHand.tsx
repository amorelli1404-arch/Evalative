"use client";

/**
 * components/dashboard/addhome/ByHand.tsx
 *
 * Starts an analysis from figures typed in, folded away until it is wanted.
 * Where addresses cannot be looked up it is the only way in, and every
 * "Analyze a property" leads here (focusAddressForm).
 */

import { useState } from "react";
import ClientHomeForm from "../clients/ClientHomeForm";
import { BY_HAND_FORM_ID } from "../ConnectPropertyCard";
import Fold from "../Fold";

interface ByHandProps {
  /** Beside the address form it is the second choice. */
  canLookUp: boolean;
  /** Open from the start, while there is nothing else to work on. */
  isOpen: boolean;
  onAdded: (propertyId: string) => void;
}

export default function ByHand({ canLookUp, isOpen, onAdded }: ByHandProps) {
  /** Counts up when the form is cleared, which starts a fresh one. */
  const [round, setRound] = useState(0);
  return (
    <Fold
      title={canLookUp ? "Type in the figures instead" : "Analyze a property"}
      detail={canLookUp ? "For an address the lookup cannot find, or one you would rather not look up" : "Type in the address and the figures you have"}
      headingLevel={3}
      isOpen={isOpen}
      className="no-print"
    >
      <div id={BY_HAND_FORM_ID} className="ws-panel p-4 md:p-5">
        <ClientHomeForm
          key={round}
          isFocusedOnOpen={round > 0}
          submitLabel="Analyze a property"
          cancelLabel="Clear the form"
          onCancel={() => setRound((current) => current + 1)}
          onAdded={(propertyId) => {
            onAdded(propertyId);
            return null;
          }}
        />
      </div>
    </Fold>
  );
}
