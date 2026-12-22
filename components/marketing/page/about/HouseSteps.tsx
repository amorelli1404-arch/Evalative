// components/marketing/page/about/HouseSteps.tsx
//
// The three steps of the sample demo as the three drawings of one house: the
// place, the frame with its measures, the house with its lights on. Chalk
// lines straight on the blue hour. The measures are the sample home's figures.

import { DEFAULT_ASSUMPTIONS } from "../../../../lib/premiumTypes";
import { StatusTag } from "../../ui";
import * as L from "./lineHouse";
import Seen from "./Seen";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const { homeValue, interestRatePercent, monthlyRent } = DEFAULT_ASSUMPTIONS;

function Lot() {
  return (
    <>
      <path d={L.LOT} className="ln ln--survey" />
      {L.PINS.map((p, i) => {
        const [x, y] = L.at(p);
        return <circle key={i} cx={x} cy={y} r="3" className="ln pin" />;
      })}
    </>
  );
}

/** A small flag on a stake. */
function Flag({ at, on }: { at: L.Point; on?: boolean }) {
  const [x, y] = L.at(at);
  return (
    <>
      <path d={`M${x} ${y}v-46`} className="ln ln--strong" />
      <path d={`M${x} ${y - 46}h30l-7 8 7 8h-30z`} className={on ? "lit" : "ln ln--strong"} />
    </>
  );
}

function Place() {
  return (
    <>
      <Lot />
      <path d={L.FOOTPRINT} className="ln ln--next" />
      <path d={L.PATH} className="ln" />
      <Flag at={[1.4, 1.6, 0]} />
      <Flag at={[5, 3.2, 0]} on />
      <Flag at={[8.6, 4.8, 0]} />
    </>
  );
}

const MEASURES: { from: L.Point; to: L.Point; out: L.Point; text: string; what: string; dx: number; dy: number; anchor: "start" | "middle" | "end" }[] = [
  { from: [0, L.D, 0], to: [L.W, L.D, 0], out: [0, 1.7, 0], text: usd(homeValue), what: "home value", dx: -8, dy: 22, anchor: "end" },
  { from: [L.W, L.D, 0], to: [L.W, 0, 0], out: [1.7, 0, 0], text: usd(monthlyRent), what: "rent a month", dx: -24, dy: 36, anchor: "start" },
  { from: [0, L.D, 0], to: [0, L.D, L.H], out: [-1.1, 0, 0], text: `${interestRatePercent}%`, what: "rate", dx: -9, dy: -4, anchor: "end" },
];

function Frame() {
  return (
    <>
      <path d={L.FOOTPRINT} className="ln ln--strong" />
      <path d={L.FRAME_BACK} className="ln ln--far" />
      <path d={L.FRAME_FRONT} className="ln ln--strong" />
      <path d={MEASURES.map((m) => L.measure(m.from, m.to, m.out)).join("")} className="ln ln--measure" />
      {MEASURES.map((m) => {
        const [x, y] = L.middle(m.from, m.to, m.out);
        const left = Math.round(x + m.dx);
        return (
          <text key={m.what} x={left} y={Math.round(y + m.dy)} textAnchor={m.anchor} className="steps__figure">
            {m.text}
            <tspan x={left} dy="20" className="steps__what">
              {m.what}
            </tspan>
          </text>
        );
      })}
    </>
  );
}

function House() {
  return (
    <>
      <Lot />
      <path d={L.PATH} className="ln" />
      <path d={L.FRONT} className="wall-face ln--strong" />
      <path d={L.GABLE} className="wall-face wall-face--side ln--strong" />
      <path d={[L.onFront(4.4, 1.1, 1.5, 1.5), L.onFront(6.9, 1.1, 1.5, 1.5), L.onGable(4.2, 1.1, 1.9, 1.5)].join("")} className="lit lit--pane" />
      <path d={L.onGable(3.85, 3.9, 1.2, 1.1)} className="lit lit--pane" />
      <path d={L.onFront(1.9, 0, 1.4, 2.5)} className="lit lit--door" />
      <g className="steps__roof">
        <path d={L.ROOF_FRONT} className="wall-face wall-face--roof ln--strong" />
        <path d={L.SHINGLES} className="ln" />
        <path d={L.ROOF_EDGE} className="ln ln--strong" />
      </g>
    </>
  );
}

const DRAWINGS = [Place, Frame, House];

export default function HouseSteps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <Seen share={0.3}>
      <ol className="steps">
        {steps.map((step, i) => {
          const Drawing = DRAWINGS[i];
          return (
            <li key={step.title} className="steps__one">
              <svg viewBox={`0 0 ${L.VIEW.width} ${L.VIEW.height}`} aria-hidden="true" className="steps__drawing">
                <Drawing />
              </svg>
              <div className="steps__text" data-quiet="">
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                {i === 1 ? <StatusTag tone="sample" onDark className="mt-4" /> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </Seen>
  );
}
