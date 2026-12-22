// components/marketing/verdict/Working.tsx
//
// The working behind a figure, line by line (lib/calcTape.ts): what it is on
// the left, the sign and the figure on the right, a sub-total or result in
// gold. calcTape.test.ts adds the lines up again.

import type { TapeLine } from "../../../lib/calcTape";

const SAYS: Record<TapeLine["op"], string> = { "": "", "+": "plus ", "−": "minus ", "×": "times ", "÷": "divided by ", "=": "equals " };

export default function Working({ lines, labelledBy }: { lines: readonly TapeLine[]; labelledBy: string }) {
  return (
    <table className="working" aria-labelledby={labelledBy}>
      <tbody>
        {lines.map((line) => (
          <tr key={line.label} data-strong={line.strong ? "" : undefined}>
            <th scope="row">{line.label}</th>
            <td>
              <span className="sr-only">{SAYS[line.op]}</span>
              <span aria-hidden="true" className="working__sign">
                {line.op}
              </span>
              {line.figure}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
