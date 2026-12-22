"use client";

import { COLORS, FONT_FAMILY } from "./theme";
import { recalculateEstimateFromComps } from "../../lib/premiumTypes";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Figure, Panel, SourceNote, TableScroll, Td, Th, ViewHeader, formatCurrency } from "./ui";

export default function ComparativeMarketAnalysis() {
  const { assumptions, comps, toggleComp } = useAssumptions();
  const estimatedValue = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const includedCount = comps.filter((c) => c.included).length;

  return (
    <div className="flex flex-col gap-10">
      <ViewHeader title="Which comparables should count?">
        Leave out a home that isn&apos;t like this one, and the estimate follows.
      </ViewHeader>

      <div>
        <p className="mb-3 text-sm font-semibold" aria-live="polite" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {includedCount} of {comps.length} included
        </p>
        <TableScroll label="Comparables to include">
          <table className="text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
            <thead>
              <tr>
                <Th align="left"><span className="sr-only">Include</span></Th>
                <Th align="left">Location</Th>
                <Th>Price</Th>
                <Th>Sq ft</Th>
                <Th>$/sq ft</Th>
                <Th>Days on market</Th>
                <Th>Distance</Th>
              </tr>
            </thead>
            <tbody>
              {comps.map((comp) => {
                const ink = comp.included ? COLORS.ink : COLORS.inkFaint;
                const muted = comp.included ? COLORS.inkMuted : COLORS.inkFaint;
                return (
                  <tr key={comp.id} className="ws-row">
                    <td className="w-12">
                      <label className="ws-check-area">
                        <input type="checkbox" className="ws-check" checked={comp.included} onChange={() => toggleComp(comp.id)} aria-label={`Include comp ${comp.addressLabel}`} />
                      </label>
                    </td>
                    <Td align="left" color={ink}>{comp.addressLabel}</Td>
                    <Td color={ink}>{formatCurrency(comp.salePrice)}</Td>
                    <Td color={muted}>{comp.sqft.toLocaleString("en-US")}</Td>
                    <Td color={ink}>${Math.round(comp.salePrice / comp.sqft)}</Td>
                    <Td color={muted}>{comp.daysOnMarket}</Td>
                    <Td color={muted}>{comp.distanceMiles} mi</Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
      </div>

      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-2">
        <Panel tone="gold">
          <Eyebrow className="mb-1">Estimated value from included comps</Eyebrow>
          <Figure>{estimatedValue !== null ? formatCurrency(estimatedValue) : "Include at least 1 comp"}</Figure>
          {estimatedValue !== null && (
            <div className="mt-2">
              <SourceNote>
                Average price per sq ft of the included comparables × your {assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.
              </SourceNote>
            </div>
          )}
        </Panel>
        <AssumptionFields keys={["livingAreaSqft", "homeValue"]} />
      </div>
    </div>
  );
}
