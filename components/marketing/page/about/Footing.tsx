// components/marketing/page/about/Footing.tsx
//
// Independence as what the house stands on: a cut through the ground, with
// three courses of stone under a cube house, each wider than the one above it.

import HouseSlot from "../../voxels/HouseSlot";

export default function Footing({ title, stones, children }: { title: string; stones: string[]; children: React.ReactNode }) {
  return (
    <div className="ground">
      <div className="ground__above page-wrap">
        <h2 id="independence-title" className="about-h2 solid" data-quiet="">
          {title}
        </h2>
        <HouseSlot house="craftsman" hour="night" shadow={0.75} className="ground__house" />
      </div>
      <div className="ground__cut">
        <span className="ground__lawn" aria-hidden="true" />
        <div className="page-wrap ground__below">
          <ul className="footing">
            {stones.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <div className="ground__note">{children}</div>
        </div>
      </div>
    </div>
  );
}
