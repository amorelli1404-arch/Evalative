"use client";

/**
 * components/dashboard/personal/useSetup.ts
 *
 * Saves the first-time setup's one home by the same path as My Properties.
 * Only what the user changed in a form is written, so figures typed
 * elsewhere are never reset by a field left blank. The home is only opened when the user asks, so a setup in progress never
 * touches the figures of whatever the workspace has open.
 */

import { useEffect, useRef } from "react";
import { asChange, confirmFigures, readConfirmedFigures, type ConfirmableFigure, type ConfirmedFigures } from "../../../lib/enteredFigures";
import { readLocalProperties, type LocalProperty } from "../../../lib/localPortfolio";
import { withLivingArea, type CheckedHome, type FigureChanges, type HomeDraft } from "../../../lib/onboarding";
import { writeOwnDraft } from "../../../lib/ownDraft";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../../../lib/premiumTypes";
import { readPropertyFacts, writePropertyFacts, type EnteredFacts } from "../../../lib/propertyFacts";
import { useAssumptions } from "../AssumptionsContext";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { browserStore } from "../usePersistedAssumptions";
import { FACTS_CHANGED_EVENT, factStore } from "../usePropertyFacts";
import { ownDraftStore, readWaitingFigures, useWorkspace } from "../workspace/WorkspaceProvider";
import type { SetupSessionState } from "./useSetupSession";

const NOT_KEPT = "This browser is blocking storage, so the property could not be kept. Allow storage for this site, reload the page and try again.";
const CHANGE_NOT_KEPT = "This browser refused to keep the change, so it is not saved. Its storage may be full or blocked. Free some space and try again, or skip this step.";
const DETAILS_NOT_KEPT = "The property is saved, but this browser had no room for its details. You can go on and add them later.";

export function readFactsOf(id: string): EnteredFacts {
  return readPropertyFacts(factStore, id, new Date().getFullYear());
}

export const readConfirmedOf = (id: string): ConfirmedFigures => readConfirmedFigures(factStore, id);

const confirmedArea = ({ livingAreaSqft }: CheckedHome): Partial<Record<ConfirmableFigure, boolean>> => ({ livingAreaSqft: livingAreaSqft === DEFAULT_ASSUMPTIONS.livingAreaSqft });

function saveFacts(id: string, change: EnteredFacts): boolean {
  const isSaved = writePropertyFacts(factStore, id, { ...readFactsOf(id), ...change }, new Date().getFullYear());
  window.dispatchEvent(new Event(FACTS_CHANGED_EVENT));
  return isSaved;
}

export interface SetupHome {
  /** The home this setup created, while it still exists. */
  home: LocalProperty | null;
  /** Creates the home, or updates its details if this setup already did. Returns what went wrong, or null. */
  saveHome: (draft: HomeDraft, checked: CheckedHome, isAreaChanged: boolean) => string | null;
  saveFigures: (changes: FigureChanges, purchasePrice: number | undefined) => string | null;
}

export function useSetupHome({ session, setSession }: SetupSessionState): SetupHome {
  const portfolio = useLocalPortfolio();
  const { assumptions: onScreen, applyAssumptions, connectedProperty } = useAssumptions();
  const { propertyId } = connectedProperty;
  const { records } = useWorkspace();
  const home = portfolio.properties.find((property) => property.id === session.homeId) ?? null;
  const isOnScreen = home !== null && records.some((record) => record.id === home.id && record.isActive);
  // Set between creating the home and the render that shows it, so a double click adds one home.
  const isCreating = useRef(false);
  useEffect(() => {
    isCreating.current = false;
  }, [session.homeId]);

  /** False when the browser refused to keep the change. */
  const updateAssumptions = (property: LocalProperty, change: (current: PropertyAssumptions) => PropertyAssumptions): boolean => {
    // Saving makes a new version, which would leave changes waiting for the old one behind.
    const waiting = isOnScreen ? null : readWaitingFigures(property, propertyId !== null);
    const stored = portfolio.update(property.id, change(property.assumptions));
    if (stored === null) return false;
    if (waiting) writeOwnDraft(ownDraftStore, stored, change(waiting));
    // When it is open, the screen gets the same change and keeps anything else not saved yet.
    if (isOnScreen) applyAssumptions(change(onScreen));
    return true;
  };

  /** The notes on which figures were typed, then the figures: whatever reads a changed figure reads its note. Both or neither. */
  const saveNoted = (property: LocalProperty, notes: Partial<Record<ConfirmableFigure, boolean>>, change: (current: PropertyAssumptions) => PropertyAssumptions): boolean => {
    const before = readConfirmedOf(property.id);
    if (!confirmFigures(factStore, property.id, notes)) return false;
    if (updateAssumptions(property, change)) return true;
    confirmFigures(factStore, property.id, asChange(before));
    return false;
  };

  const createHome = (draft: HomeDraft, checked: CheckedHome): string | null => {
    if (isCreating.current) return null;
    const added = portfolio.add(draft.name, draft.location, withLivingArea(DEFAULT_ASSUMPTIONS, checked.livingAreaSqft));
    if ("error" in added) return added.error;
    if (!readLocalProperties(browserStore).some((property) => property.id === added.id)) {
      portfolio.remove(added.id);
      return NOT_KEPT;
    }
    isCreating.current = true;
    setSession({ homeId: added.id });
    const isNoted = confirmFigures(factStore, added.id, confirmedArea(checked));
    return saveFacts(added.id, checked.facts) && isNoted ? null : DETAILS_NOT_KEPT;
  };

  const saveHome = (draft: HomeDraft, checked: CheckedHome, isAreaChanged: boolean): string | null => {
    if (home === null) return createHome(draft, checked);
    if (isAreaChanged) {
      if (!saveNoted(home, confirmedArea(checked), (current) => withLivingArea(current, checked.livingAreaSqft))) return CHANGE_NOT_KEPT;
    }
    // Named one by one, so a detail cleared in the form is cleared here too.
    const { propertyType, bedrooms, bathrooms } = checked.facts;
    return saveFacts(home.id, { propertyType, bedrooms, bathrooms }) ? null : DETAILS_NOT_KEPT;
  };

  const saveFigures = ({ figures, confirmed }: FigureChanges, purchasePrice: number | undefined): string | null => {
    if (home === null) return null;
    if (Object.keys(figures).length > 0 && !saveNoted(home, confirmed, (current) => ({ ...current, ...figures }))) return CHANGE_NOT_KEPT;
    return saveFacts(home.id, { purchasePrice }) ? null : DETAILS_NOT_KEPT;
  };

  // The forms start from what is on screen, so they show figures typed in the workspace and not saved yet.
  return { home: home && isOnScreen ? { ...home, assumptions: onScreen } : home, saveHome, saveFigures };
}
