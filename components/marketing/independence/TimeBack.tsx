"use client";

// components/marketing/independence/TimeBack.tsx
//
// One row of "For your agency" (chapters/ChAgency.tsx): three figures from the
// 2026 RPR CMA survey, and below them an example of what saved time is worth.
//
// The survey's figures are RPR's, about agents who use RPR, and say nothing
// about Evalative. The example is arithmetic on assumptions the visitor can
// change (lib/timeSaved.ts), and the sheet says so. Look: time-back.css.

import { useId, useState } from "react";
import { CMA_SURVEY_URL, WITHIN_AN_HOUR } from "../../../lib/cmaSurvey";
import { PLAN_CUSTOM_LINE, PLAN_PRICE } from "../../../lib/plan";
import { cleanEntry, needsCustomPrice, TIME_SAVED_START, timeSaved, type TimeSavedField } from "../../../lib/timeSaved";
import { StatusTag } from "../ui";
import "./time-back.css";

const FINDINGS = [
  { figure: "76.2%", label: "say finding the right comparable sales is among the most time-consuming parts of a CMA." },
  { figure: "84.4%", label: "say it is very or extremely important to respond quickly to a potential seller." },
  { figure: WITHIN_AN_HOUR, label: "typically give a seller a first CMA, price range or recommended price within an hour." },
];

const FIELDS: readonly { id: TimeSavedField; label: string; before?: string }[] = [
  { id: "agents", label: "Agents" },
  { id: "valuations", label: "Valuations each, a month" },
  { id: "minutes", label: "Minutes saved on each" },
  { id: "rate", label: "Value of an hour", before: "$" },
];

const UNKNOWN = "\u2013";
const hoursText = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const dollarsText = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function Findings() {
  return (
    <dl className="gain__findings">
      {FINDINGS.map(({ figure, label }) => (
        <div key={figure}>
          <dt className="figure">{figure}</dt>
          <dd>{label}</dd>
        </div>
      ))}
    </dl>
  );
}

function Example() {
  const [entries, setEntries] = useState(TIME_SAVED_START);
  const formId = useId();
  const saved = timeSaved(entries);
  const set = (field: TimeSavedField, value: string) => setEntries((now) => ({ ...now, [field]: value }));
  const results = [
    { figure: saved ? hoursText.format(saved.hours) : UNKNOWN, label: "hours recovered a month" },
    { figure: saved ? dollarsText.format(saved.value) : UNKNOWN, label: "in time value a month" },
    needsCustomPrice(entries)
      ? { figure: "Custom", label: "pricing for bigger agencies" }
      : { figure: PLAN_PRICE, label: "a month for Evalative" },
  ];

  return (
    <div role="group" aria-labelledby={`${formId}-title`} className="glass gain__sheet">
      <div className="gain__head">
        <h4 id={`${formId}-title`}>What could that time be worth?</h4>
        <StatusTag tone="sample" onDark>
          Sample estimate. Change the numbers.
        </StatusTag>
      </div>
      <div className="gain__fields">
        {FIELDS.map(({ id, label, before }) => (
          <div key={id}>
            <label htmlFor={`${formId}-${id}`}>{label}{before && <span className="sr-only"> in dollars</span>}</label>
            <span className="gain__field">
              {before && <span aria-hidden="true">{before}</span>}
              <input
                id={`${formId}-${id}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={entries[id]}
                onChange={(event) => set(id, cleanEntry(id, event.target.value))}
                onBlur={() => Number(entries[id]) > 0 || set(id, TIME_SAVED_START[id])}
              />
            </span>
          </div>
        ))}
      </div>
      <dl className="gain__results">
        {results.map(({ figure, label }) => (
          <div key={label}>
            <dt className="figure">{figure}</dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
      <p className="sr-only" role="status">
        {saved && `Estimate: ${hoursText.format(saved.hours)} hours recovered and ${dollarsText.format(saved.value)} in time value a month.`}
      </p>
      <p className="gain__unlimited">
        <strong>Unlimited valuations.</strong> The price stays the same however many your agents prepare.
      </p>
      <p className="gain__fine">
        Estimates only. The time saved is our assumption, not a result of the survey, and time value is not income. {PLAN_CUSTOM_LINE}.
      </p>
    </div>
  );
}

export default function TimeBack() {
  return (
    <li data-rise="" className="gain">
      <div className="gain__top">
        <h3 className="title title--sm">The time behind every valuation</h3>
        <p>
          A comparative market analysis (CMA) takes time, and agents say a quick reply matters. This is what 244 Realtors who use Realtors Property Resource (RPR) said in April and May 2026.{" "}
          <a href={CMA_SURVEY_URL} target="_blank" rel="noopener noreferrer">
            Source: 2026 RPR CMA survey<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      </div>
      <Findings />
      <Example />
    </li>
  );
}
