"use client";

/**
 * components/dashboard/RenovationROI.tsx
 *
 * Renovation return: every project compared on what it costs and how much
 * of that a sale is estimated to return, the plan the checked ones make up,
 * and two photos of the room. Starting figures are the published national
 * averages (NATIONAL_ROI_BY_PROJECT); the plan and photos belong to the
 * home that is open.
 */

import { useEffect, useState } from "react";
import { readKitchenPlan, writeAfterPhotoKind, type AfterPhotoKind } from "../../lib/kitchenRenovation/planStorage";
import BeforeAfterPhotos from "./BeforeAfterPhotos";
import RenovationComparison from "./RenovationComparison";
import RenovationPlan from "./RenovationPlan";
import { Notice } from "./cards";
import Fold from "./Fold";
import { SectionHeader, SourceNote } from "./ui";
import { useRenovationPlan } from "./useRenovationPlan";
import { browserStore } from "./usePersistedAssumptions";
import type { PanelProps } from "./PremiumDashboard";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";

/** What the second photo shows, kept with the home's kitchen plan so both renovation views agree. The sample keeps nothing. */
function useAfterPhotoKind(propertyId: string | null) {
  const [kind, setKind] = useState<AfterPhotoKind | undefined>(undefined);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    setKind(propertyId === null ? undefined : readKitchenPlan(browserStore, propertyId)?.afterPhotoKind);
  }, [propertyId]);
  const change = (next: AfterPhotoKind | undefined) => {
    setKind(next);
    const isKept = propertyId === null || writeAfterPhotoKind(browserStore, propertyId, next);
    setProblem(isKept ? null : "This browser did not save what the second photo shows, because its storage is full or blocked.");
  };
  return { kind, change, problem };
}

type RenovationROIProps = Partial<Pick<PanelProps, "onNavigate">>;

export default function RenovationROI(props: RenovationROIProps) {
  const { id } = useOpenProperty();
  return <RenovationReturn key={id ?? "sample"} propertyId={id} {...props} />;
}

function RenovationReturn({ propertyId, onNavigate }: RenovationROIProps & { propertyId: string | null }) {
  const { canConnect } = useWorkspace();
  const photoKind = useAfterPhotoKind(propertyId);
  const plan = useRenovationPlan(propertyId);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        className=""
        level="view"
        eyebrow="Renovation return"
        title="How much would you get back when you sell?"
        description="What each project may cost, next to what it may add to the sale price. Getting your money back is not a profit, and it is not guaranteed."
      />

      {plan.isSaveRefused && (
        <Notice tone="negative" role="alert" title="This browser did not save your last change">
          Its storage is full or blocked. The plan stays on screen until you leave this view.
        </Notice>
      )}

      <div className="flex flex-col gap-4">
        <RenovationComparison plan={plan} onOpenKitchen={onNavigate ? () => onNavigate("kitchen") : undefined} />
        <RenovationPlan plan={plan} />
        <SourceNote>
          Starting costs and recovery rates are published US national averages, named under each project, not local quotes: replace them with a
          contractor&apos;s quote and a local agent&apos;s view of the value added. The landscape figure is an estimate by landscape professionals
          and REALTORS, not a record of sales.{canConnect && " Connect a real property for this address's own figures under Scenarios, Ask about your home."}
          Nothing here inspects the home: wiring, plumbing, damp and structure cannot be judged from a photo or a survey. Kept in this browser for this property.
        </SourceNote>
      </div>

      <Fold title="Before and after photos" detail="Put two photos of a room side by side and slide between them">
        <BeforeAfterPhotos propertyId={propertyId} kind={photoKind.kind} onKind={photoKind.change} kindProblem={photoKind.problem} />
      </Fold>
    </div>
  );
}
