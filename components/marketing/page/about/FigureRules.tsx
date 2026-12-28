// components/marketing/page/about/FigureRules.tsx
//
// "How we treat figures": three rules the dashboard keeps, side by side.

import StaggerRise from "../../motion/StaggerRise";

const RULES: readonly { title: string; body: string }[] = [
  { title: "You see where figures come from", body: "A sale you typed in, a file you imported or a formula: the dashboard says which. Where a date is known, it is shown too." },
  { title: "Missing figures are named", body: "When something is missing, the dashboard says what it is, so you know before your client asks." },
  { title: "You can check the formulas", body: "The math is laid out line by line, so you can follow it with your client and answer any question about it." },
];

export default function FigureRules() {
  return (
    <section aria-labelledby="figures-title" className="wrap about-proof">
      <h2 id="figures-title" className="title">
        How we treat figures
      </h2>
      <p className="about-proof__lede">A price is only as good as what stands behind it. So the dashboard shows it.</p>
      <StaggerRise as="ul" role="list" className="about-proof__cases">
        {RULES.map(({ title, body }) => (
          <li key={title} data-rise="">
            <h3>{title}</h3>
            <p>{body}</p>
          </li>
        ))}
      </StaggerRise>
    </section>
  );
}
