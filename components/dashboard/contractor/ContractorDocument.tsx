"use client";

/**
 * components/dashboard/contractor/ContractorDocument.tsx
 *
 * The Contractor-Ready Renovation Report as a document: cover with a
 * drawing-style title block, then numbered sections a contractor can price
 * from. Layout only: every figure and sentence comes from the
 * ContractorReport (lib/contractorReport), and every figure carries where it
 * came from. Styles are the .cr classes in app/globals.css, the same on
 * screen and on paper.
 */

import type { ReactNode } from "react";
import BrandWordmark from "../../BrandWordmark";
import { FIGURE_SOURCE_LABELS, TO_BE_CONFIRMED, type ContractorReport, type CostRange, type FigureSource, type ReportQuantity } from "../../../lib/contractorReport/types";

export interface DocumentPhoto {
  id: string;
  url: string;
  name: string;
  caption: string;
  /** Only a photo of the kitchen itself may stand for it on the cover. */
  kind: "kitchen" | "plan" | "inspiration";
}

export interface DocumentAttachment {
  id: string;
  name: string;
  /** "PDF · 1.2 MB". */
  detail: string;
}

const usd = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;
const range = (cost: CostRange) => `${usd(cost.low)} – ${usd(cost.high)}`;
const SOURCE_SHORT: Record<FigureSource, string> = { user: "Homeowner", calculated: "Calculated", estimated: "Estimate", contractor: "Contractor to confirm" };

/** Said under every picture that is not the kitchen itself. */
const KIND_CAPTION: Record<Exclude<DocumentPhoto["kind"], "kitchen">, string> = { plan: "Floor plan", inspiration: "Inspiration, not this kitchen" };

function PhotoGrid({ photos, prefix }: { photos: DocumentPhoto[]; prefix: string }) {
  return (
    <div className="cr-photos">
      {photos.map((photo, index) => {
        const kind = photo.kind === "kitchen" ? null : KIND_CAPTION[photo.kind];
        return (
          <figure key={photo.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
            <img src={photo.url} alt={[kind, photo.caption || photo.name].filter(Boolean).join(": ")} />
            <figcaption><span className="cr-mono">{prefix}{index + 1}</span> · {kind && <strong>{kind} · </strong>}{photo.caption || photo.name}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

function Src({ source }: { source: FigureSource }) {
  return <span className={`cr-src cr-src-${source}`} title={FIGURE_SOURCE_LABELS[source]}>{SOURCE_SHORT[source]}</span>;
}

function Amount({ value, unit }: { value: number | null; unit: string }) {
  if (value === null) return <span className="cr-tbc">{TO_BE_CONFIRMED}</span>;
  const shown = Number.isInteger(value) ? value.toLocaleString("en-US") : value.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return <span className="cr-mono">{shown} {unit}</span>;
}

function Section({ number, title, tag, children, newPage = false }: { number: number; title: string; tag?: string; children: ReactNode; newPage?: boolean }) {
  return (
    <section className={`cr-section${newPage ? " cr-new-page" : ""}`} aria-labelledby={`cr-s${number}`}>
      <div className="cr-section-head">
        <span className="cr-num">{String(number).padStart(2, "0")}</span>
        <h2 id={`cr-s${number}`}>{title}</h2>
        {tag ? <span className="cr-section-tag">{tag}</span> : <span />}
      </div>
      <div className="cr-section-body">{children}</div>
    </section>
  );
}

function List({ items, empty }: { items: string[]; empty?: string }) {
  if (items.length === 0) return empty ? <p className="cr-muted">{empty}</p> : null;
  return <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

function QuantityTable({ rows, caption }: { rows: ReportQuantity[]; caption?: string }) {
  return (
    <div className="cr-table-wrap">
      <table className="cr-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead><tr><th scope="col">Item</th><th scope="col" className="cr-n">Quantity</th><th scope="col">Source</th><th scope="col">Method</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td className="cr-n"><Amount value={row.value} unit={row.unit} /></td>
              <td><Src source={row.source} /></td>
              <td className="cr-muted">{row.method}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ContractorDocument({
  report, photos, attachments,
}: {
  report: ContractorReport;
  photos: DocumentPhoto[];
  attachments: DocumentAttachment[];
}) {
  const { reference, cost } = report;
  const fieldValue = (label: string) => report.project.find((field) => field.label === label);
  const address = fieldValue("Property address");
  const area = fieldValue("Renovation area");
  const kitchenPhotos = photos.filter((photo) => photo.kind === "kitchen");
  const otherImages = photos.filter((photo) => photo.kind !== "kitchen");
  const coverPhotos = kitchenPhotos.slice(0, 3);
  const included = report.packages.filter((pkg) => !pkg.optional);
  const optional = report.packages.filter((pkg) => pkg.optional);
  let n = 0;
  const next = () => (n += 1);

  return (
    <article className="cr" aria-label={report.title}>
      {/* Cover */}
      <div className="cr-cover">
        <div className="cr-brandline">
          <BrandWordmark height={20} />
          <span>Renovation specification</span>
        </div>
        <p className="cr-doc-kind">Contractor-ready specification &amp; quotation request</p>
        <h1>{report.title}</h1>
        <p className="cr-cover-lede">
          {address?.isConfirmed ? address.value : "Property address to be confirmed"}
          {area ? ` · ${area.value}` : ""}
        </p>
        {coverPhotos.length > 0 && (
          <div className={`cr-cover-photos${coverPhotos.length === 1 ? " cr-single" : ""}`}>
            {coverPhotos.map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element -- the homeowner's own photo as a local object URL
              <img key={photo.id} src={photo.url} alt={photo.caption || photo.name} />
            ))}
          </div>
        )}
        <dl className="cr-titleblock" style={{ marginTop: coverPhotos.length > 0 ? 18 : undefined }}>
          <div className="cr-wide"><dt>Project</dt><dd>{report.title}</dd></div>
          <div><dt>Reference</dt><dd className="cr-mono">{reference.ref}</dd></div>
          <div><dt>Revision</dt><dd className="cr-mono">v{reference.version}</dd></div>
          <div className="cr-wide"><dt>Property</dt><dd>{address?.value ?? TO_BE_CONFIRMED}</dd></div>
          <div><dt>Area</dt><dd>{area?.value ?? "Kitchen"}</dd></div>
          <div><dt>Issued</dt><dd>{reference.date}</dd></div>
          {report.parties.map((party) => (
            <div key={party.label}><dt>{party.label}</dt><dd>{party.value}</dd></div>
          ))}
          {/* Status fills what is left of the last row of four. */}
          <div style={{ gridColumn: `span ${4 - (report.parties.length % 4)}` }}>
            <dt>Status</dt><dd>Preliminary · for quotation</dd>
          </div>
        </dl>
        <p className="cr-cover-notice">{report.disclaimer}</p>
      </div>

      {/* 01 Summary */}
      <Section number={next()} title="Executive project summary">
        {report.summary.map((line) => <p key={line}>{line}</p>)}
        <h3>Project facts</h3>
        <dl className="cr-rows">
          {report.project.map((field) => (
            <div key={field.label}><dt>{field.label}</dt><dd className={field.isConfirmed ? undefined : "cr-tbc"}>{field.value}</dd></div>
          ))}
        </dl>
        {report.hasWork && (
          <div className="cr-callout">
            Preliminary budget for the included work: <strong>{usd(cost.total.expected)}</strong> expected, range {range(cost.total)}, including {cost.contingencyPercent}% contingency.
            {cost.budgetNote ? ` ${cost.budgetNote}` : ""}
          </div>
        )}
      </Section>

      {/* 02 Condition */}
      <Section number={next()} title="Existing condition" tag={report.condition.isReported ? "Homeowner-reported" : "Not reported"}>
        {report.condition.isReported && <div className="cr-table-wrap">
          <table className="cr-table">
            <thead><tr><th scope="col">Element</th><th scope="col">Reported condition</th><th scope="col">Source</th></tr></thead>
            <tbody>
              {report.condition.rows.map((row) => (
                <tr key={row.part}><th scope="row">{row.label}</th><td>{row.conditionLabel}</td><td className="cr-muted">{row.source}</td></tr>
              ))}
            </tbody>
          </table>
        </div>}
        <div className="cr-callout">{report.condition.note}</div>
        {kitchenPhotos.length > 0 && (
          <>
            <h3>Photographs supplied by the homeowner</h3>
            <PhotoGrid photos={kitchenPhotos} prefix="P" />
          </>
        )}
        {otherImages.length > 0 && (
          <>
            <h3>Plans and inspiration images supplied by the homeowner</h3>
            <PhotoGrid photos={otherImages} prefix="R" />
          </>
        )}
      </Section>

      {/* 03 Scope */}
      <Section number={next()} title="Detailed scope of work" tag={`${included.length} packages${optional.length ? ` + ${optional.length} optional` : ""}`}>
        {!report.hasWork && <p className="cr-muted">{report.summary[0] ?? "No work is selected yet."}</p>}
        {report.packages.map((pkg) => (
          <div key={pkg.id} className="cr-package">
            <div className="cr-package-head">
              <span className="cr-num">{n}.{pkg.number}</span>
              <h3 style={{ margin: 0 }}>{pkg.title}</h3>
              {pkg.optional && <span className="cr-badge">Optional · priced separately</span>}
              <span className="cr-mono cr-muted" style={{ marginLeft: "auto", fontSize: "8pt" }}>{pkg.cost ? range(pkg.cost) : "Contractor to price"}</span>
            </div>
            <p style={{ marginTop: 4 }}>{pkg.description}</p>
            <div className="cr-package-grid">
              <div>
                <h4>Work required</h4>
                <List items={pkg.work} />
              </div>
              <div>
                <h4>Materials</h4>
                <List items={pkg.materials} empty="None beyond consumables." />
                {pkg.quality && <p className="cr-muted" style={{ marginTop: 4 }}>Quality: {pkg.quality}</p>}
              </div>
            </div>
            {pkg.quantities.length > 0 && <QuantityTable rows={pkg.quantities} caption={`${pkg.title} quantities`} />}
            <div className="cr-package-grid" style={{ marginTop: 6 }}>
              <div>
                <span className="cr-label">Depends on</span>
                <p>{pkg.dependsOn.length ? pkg.dependsOn.map((id) => report.packages.find((p) => p.id === id)?.title ?? id).join(", ") : "Can start first"}</p>
              </div>
              <div>
                <span className="cr-label">Contractor to confirm</span>
                <List items={pkg.toConfirm} empty="Nothing beyond the measurements." />
              </div>
            </div>
          </div>
        ))}
        {report.excludedPackages.length > 0 && (
          <div className="cr-callout">
            <strong>Not part of this job.</strong> The homeowner has excluded: {report.excludedPackages.map((pkg) => pkg.title).join(", ")}. Do not price these.
          </div>
        )}
      </Section>

      {/* 04 Materials */}
      <Section number={next()} title="Materials & finishes schedule" tag="Provisional unless marked">
        <div className="cr-table-wrap">
          <table className="cr-table">
            <thead><tr><th scope="col">Category</th><th scope="col">Specification</th><th scope="col">Quality / finish</th><th scope="col" className="cr-n">Quantity</th><th scope="col">Alternatives</th></tr></thead>
            <tbody>
              {report.materialsSchedule.map((row) => (
                <tr key={`${row.category}-${row.specification}`}>
                  <th scope="row">{row.category}{row.provisional && <span className="cr-src">Provisional</span>}</th>
                  <td>{row.specification}{row.dimensions && <span className="cr-muted"> · {row.dimensions}</span>}</td>
                  <td>{row.quality}{row.finish ? ` · ${row.finish}` : ""}</td>
                  <td className="cr-n"><Amount value={row.quantity} unit={row.unit} /><br /><Src source={row.source} /></td>
                  <td className="cr-muted">{row.alternatives.join("; ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* 05 Quantities */}
      <Section number={next()} title="Quantities & measurements" tag="Preliminary">
        <QuantityTable rows={report.quantitySchedule} caption="Quantity schedule" />
        <p className="cr-muted" style={{ marginTop: 6 }}>
          Source key: <Src source="user" /> {FIGURE_SOURCE_LABELS.user}. <Src source="calculated" /> {FIGURE_SOURCE_LABELS.calculated}. <Src source="estimated" /> From published data or a standard dimension, not this kitchen. <Src source="contractor" /> Not known: measure on site.
        </p>
      </Section>

      {/* 06 Cost */}
      <Section number={next()} title="Preliminary cost breakdown" tag="Not a quotation">
        <div className="cr-table-wrap">
          <table className="cr-table">
            <thead><tr><th scope="col" style={{ width: "28%" }}>Category</th><th scope="col" className="cr-n">Materials</th><th scope="col" className="cr-n">Labor</th><th scope="col" className="cr-n">Low</th><th scope="col" className="cr-n">Expected</th><th scope="col" className="cr-n">High</th></tr></thead>
            <tbody>
              {cost.byCategory.map((row) => (
                <tr key={row.category}>
                  <th scope="row">{row.category}</th>
                  <td className="cr-n cr-mono">{usd(row.materials)}</td><td className="cr-n cr-mono">{usd(row.labor)}</td>
                  <td className="cr-n cr-mono">{usd(row.low)}</td><td className="cr-n cr-mono">{usd(row.expected)}</td><td className="cr-n cr-mono">{usd(row.high)}</td>
                </tr>
              ))}
              <tr><th scope="row">Subtotal</th><td className="cr-n cr-mono">{usd(cost.materials)}</td><td className="cr-n cr-mono">{usd(cost.labor)}</td><td className="cr-n cr-mono">{usd(cost.subtotal.low)}</td><td className="cr-n cr-mono">{usd(cost.subtotal.expected)}</td><td className="cr-n cr-mono">{usd(cost.subtotal.high)}</td></tr>
              <tr><th scope="row">Sales tax</th><td colSpan={2} className="cr-muted">{cost.salesTaxAssumption}</td><td className="cr-n cr-mono">{usd(cost.salesTax.low)}</td><td className="cr-n cr-mono">{usd(cost.salesTax.expected)}</td><td className="cr-n cr-mono">{usd(cost.salesTax.high)}</td></tr>
              <tr><th scope="row">Contingency</th><td colSpan={2} className="cr-muted">{cost.contingencyPercent}% allowance</td><td className="cr-n cr-mono">{usd(cost.contingency.low)}</td><td className="cr-n cr-mono">{usd(cost.contingency.expected)}</td><td className="cr-n cr-mono">{usd(cost.contingency.high)}</td></tr>
            </tbody>
            <tfoot><tr><td>Estimated total</td><td colSpan={2} /><td className="cr-n cr-mono">{usd(cost.total.low)}</td><td className="cr-n cr-mono">{usd(cost.total.expected)}</td><td className="cr-n cr-mono">{usd(cost.total.high)}</td></tr></tfoot>
          </table>
        </div>
        {cost.options.length > 0 && (
          <>
            <h3>Optional items, priced separately</h3>
            <dl className="cr-rows">
              {cost.options.map((option) => <div key={option.id}><dt>{option.title}</dt><dd className="cr-mono">{option.cost ? `${usd(option.cost.expected)} expected · ${range(option.cost)}` : "Contractor to price"}</dd></div>)}
            </dl>
          </>
        )}
        <div className="cr-package-grid" style={{ marginTop: 10 }}>
          <div><h4>Excluded from these figures</h4><List items={cost.exclusions} /></div>
          <div><h4>Selected but not priced</h4><List items={cost.unpriced} empty="Every selected item is priced." /></div>
        </div>
        <div className="cr-callout">{cost.basis}</div>
      </Section>

      {/* 07 Timeline */}
      <Section number={next()} title="Indicative project timeline" tag="Provisional">
        <div className="cr-table-wrap">
          <table className="cr-table">
            <thead><tr><th scope="col">Phase</th><th scope="col">Duration</th><th scope="col">After</th><th scope="col">Notes</th></tr></thead>
            <tbody>
              {report.timeline.phases.map((phase) => (
                <tr key={phase.key}>
                  <th scope="row">{phase.label}{phase.isWaiting && <span className="cr-src">Lead time</span>}{phase.canOverlap && <span className="cr-src">Can overlap</span>}</th>
                  <td className="cr-mono">{phase.duration}</td>
                  <td className="cr-muted">{phase.dependsOn ? report.timeline.phases.find((p) => p.key === phase.dependsOn)?.label ?? "—" : "Start"}</td>
                  <td className="cr-muted">{phase.detail}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>Overall</td><td className="cr-mono" colSpan={3}>{report.timeline.total}</td></tr></tfoot>
          </table>
        </div>
        <p className="cr-muted" style={{ marginTop: 6 }}>{report.timeline.note}</p>
      </Section>

      {/* 08 Quotation request */}
      <Section number={next()} title="Contractor quotation request" tag="For the contractor to complete" newPage>
        <p>{report.quotationRequest.intro}</p>
        <h3>Please confirm in your quotation</h3>
        <List items={report.quotationRequest.requirements} />
        <div className="cr-table-wrap">
          <table className="cr-table cr-table-response">
            <thead><tr><th scope="col">Work package</th><th scope="col" className="cr-n" style={{ width: "16%" }}>Your price</th><th scope="col" style={{ width: "12%" }}>Materials incl.</th><th scope="col" style={{ width: "12%" }}>Labor incl.</th><th scope="col" style={{ width: "30%" }}>Notes</th></tr></thead>
            <tbody>
              {report.quotationRequest.responseRows.map((row) => (
                <tr key={row.number}>
                  <th scope="row"><span className="cr-mono cr-muted">{row.number}</span> {row.title}{row.isOption && <span className="cr-src">Option</span>}</th>
                  <td className="cr-blank" /><td className="cr-blank">Yes / No</td><td className="cr-blank">Yes / No</td><td className="cr-blank" />
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>Total quoted</td><td className="cr-blank" colSpan={4} /></tr></tfoot>
          </table>
        </div>
        <div className="cr-signoff">
          <div><span>Contractor name, license number and date</span></div>
          <div><span>Quotation valid until</span></div>
        </div>
      </Section>

      {/* 09 Technical */}
      <Section number={next()} title="Technical considerations" tag="Needs a licensed professional">
        <List items={report.technical} />
        <div className="cr-callout">Nothing in this document is an inspection, an engineering assessment, a permit or a code approval.</div>
      </Section>

      {/* 10 Checklist */}
      <Section number={next()} title="Project checklist">
        <div className="cr-checklist">
          <div><h4>Before work</h4><ul>{report.checklist.before.map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div><h4>During work</h4><ul>{report.checklist.during.map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div><h4>After work</h4><ul>{report.checklist.after.map((item) => <li key={item}>{item}</li>)}</ul></div>
        </div>
      </Section>

      {attachments.length > 0 && (
        <Section number={next()} title="Supporting documents" tag="Sent separately">
          <div className="cr-table-wrap">
            <table className="cr-table">
              <thead><tr><th scope="col">Ref</th><th scope="col">Document</th><th scope="col">Type</th></tr></thead>
              <tbody>{attachments.map((doc, index) => <tr key={doc.id}><td className="cr-mono">D{index + 1}</td><th scope="row">{doc.name}</th><td className="cr-muted">{doc.detail}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="cr-muted" style={{ marginTop: 6 }}>Listed for reference; send these files alongside this document.</p>
        </Section>
      )}

      <p className="cr-cover-notice" style={{ marginTop: 24, borderTop: "0.5pt solid var(--cr-rule)", paddingTop: 8 }}>
        <span className="cr-mono">{reference.ref} · v{reference.version} · {reference.date}</span> · {report.disclaimer}
      </p>
    </article>
  );
}
