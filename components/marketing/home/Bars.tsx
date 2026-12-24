// components/marketing/home/Bars.tsx
//
// Two options as two bars from the same zero. The name and the amount stand in
// words beside each bar, so nothing depends on its color.

import type { ComparisonBar } from "./comparisons";

export default function Bars({ bars, measure }: { bars: readonly ComparisonBar[]; measure: string }) {
  return (
    <figure className="bars">
      <figcaption>{measure}</figcaption>
      <ul>
        {bars.map(({ label, amount, percent, isAhead }) => (
          <li key={label} data-ahead={isAhead || undefined}>
            <span className="bars__label">
              {label}
              {isAhead ? <span className="bars__note">Better option</span> : null}
            </span>
            <span className="bars__amount">{amount}</span>
            <span aria-hidden="true" className="bars__track">
              <span style={{ width: `${percent}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
