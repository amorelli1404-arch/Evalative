// components/marketing/cards/Seal.tsx
//
// A foil seal pressed into the sheet: "Sample verdict", with the house of
// the logo in the middle. The foil turns with the light (--lx, --ly from
// light/layer.ts). Decoration: the card also says "Sample data" in words.

const TEETH = 44;
const EDGE = `polygon(${Array.from({ length: TEETH * 2 }, (_, i) => {
  const a = (i / (TEETH * 2)) * Math.PI * 2;
  const r = i % 2 ? 47.6 : 50;
  return `${(50 + Math.cos(a) * r).toFixed(2)}% ${(50 + Math.sin(a) * r).toFixed(2)}%`;
}).join(",")})`;

const HOUSE = "M50 29.5 71 47h-5.4v21.5H34.4V47H29zM45.4 68.5V55.6h9.2v12.9";

export default function Seal({ className = "" }: { className?: string }) {
  return (
    <div className={`seal ${className}`} aria-hidden="true">
      <div className="seal__foil" style={{ clipPath: EDGE }}>
        <svg viewBox="0 0 100 100">
          <defs>
            <path id="seal-top" d="M50 50m-37.6 0a37.6 37.6 0 1 1 75.2 0" />
            <path id="seal-foot" d="M50 50m-42.6 0a42.6 42.6 0 0 0 85.2 0" />
          </defs>
          {/* Every line twice: light from one side, shade from the other. */}
          {[
            { move: "translate(.55 .6)", ink: "#fff3cb" },
            { move: "translate(-.3 -.35)", ink: "#6b4708" },
          ].map((layer) => (
            <g key={layer.ink} transform={layer.move} fill="none" stroke={layer.ink} strokeWidth="1.1" opacity=".82">
              <circle cx="50" cy="50" r="46.2" strokeWidth=".7" />
              <circle cx="50" cy="50" r="33" />
              <path d={HOUSE} strokeWidth="1.7" strokeLinejoin="round" />
              <g fill={layer.ink} stroke="none" fontFamily="var(--font-montserrat)" fontWeight="700" fontSize="8.4" letterSpacing=".55" textAnchor="middle">
                <text>
                  <textPath href="#seal-top" startOffset="50%">
                    Sample verdict
                  </textPath>
                </text>
                <text>
                  <textPath href="#seal-foot" startOffset="50%">
                    Not an appraisal
                  </textPath>
                </text>
              </g>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
