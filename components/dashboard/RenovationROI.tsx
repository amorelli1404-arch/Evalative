"use client";

/**
 * components/dashboard/RenovationROI.tsx
 *
 * Work before listing: every project compared on what it costs and what it
 * may add to the sale price, the plan the checked ones make up, and two
 * photos of the room. Starting figures are the published national averages
 * (NATIONAL_ROI_BY_PROJECT); the plan and photos belong to the property
 * that is open.
 */

import { useEffect, useState } from "react";
import KeptWhere from "./agency/KeptWhere";
import { readAfterPhotoKind, writeAfterPhotoKind, type AfterPhotoKind } from "../../lib/kitchenRenovation/planStorage";
import BeforeAfterPhotos from "./BeforeAfterPhotos";
import RenovationComparison from "./RenovationComparison";
import RenovationPlan from "./RenovationPlan";
import { Notice } from "./cards";
import Fold from "./Fold";
import { SectionHeader, SourceNote } from "./ui";
import { useRenovationPlan } from "./useRenovationPlan";
import { browserStore } from "./usePersistedAssumptions";
import { useOpenProperty } from "./workspace/useOpenProperty";

/** What the second photo shows, kept per property. The sample keeps nothing. */
function useAfterPhotoKind(propertyId: string | null) {
  const [kind, setKind] = useState<AfterPhotoKind | undefined>(undefined);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    setKind(propertyId === null ? undefined : readAfterPhotoKind(browserStore, propertyId));
  }, [propertyId]);
  const change = (next: AfterPhotoKind | undefined) => {
    setKind(next);
    const isKept = propertyId === null || writeAfterPhotoKind(browserStore, propertyId, next);
    setProblem(isKept ? null : "This browser did not save what the second photo shows, because its storage is full or blocked.");
  };
  return { kind, change, problem };
}

export default function RenovationROI() {
  const { id } = useOpenProperty();
  return <WorkBeforeListing key={id ?? "sample"} propertyId={id} />;
}

function WorkBeforeListing({ propertyId }: { propertyId: string | null }) {
  const photoKind = useAfterPhotoKind(propertyId);
  const plan = useRenovationPlan(propertyId);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        className=""
        level="view"
        eyebrow="Work before listing"
        title="What work costs, and what it may add to the price"
        description="Compare projects with your client before you list. Recovering the cost is not a profit, and it is not guaranteed."
      />

      {plan.isSaveRefused && (
        <Notice tone="negative" role="alert" title="This browser did not save your last change">
          Its storage is full or blocked. The plan stays on screen until you leave this view.
        </Notice>
      )}

      <div className="flex flex-col gap-4">
        <RenovationComparison plan={plan} />
        <RenovationPlan plan={plan} />
        <SourceNote>
          Starting costs and recovery rates are published US national averages, named under each project, not local quotes: replace them with a
          contractor&apos;s quote and your own view of the value added in this market. The landscape figure is an estimate by landscape professionals
          and REALTORS, not a record of sales.
          Nothing here inspects the property: wiring, plumbing, damp and structure cannot be judged from a photo or a survey. <KeptWhere shared="Kept with your agency for this property." here="Kept in this browser for this property." />
        </SourceNote>
      </div>

      <Fold title="Before and after photos" detail="Show your client two photos of a room and slide between them">
        <BeforeAfterPhotos propertyId={propertyId} kind={photoKind.kind} onKind={photoKind.change} kindProblem={photoKind.problem} />
      </Fold>
    </div>
  );
}
