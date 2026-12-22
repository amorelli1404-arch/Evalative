import type { Metadata } from "next";
import Link from "next/link";
import EveningPage, { EveningSection, PageOpener } from "../../components/marketing/page/EveningPage";
import FaqCatalogue from "../../components/marketing/page/faq/FaqCatalogue";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../../components/marketing/tokens";
import { buttonProps } from "../../components/marketing/ui";
import HouseSlot from "../../components/marketing/voxels/HouseSlot";

/**
 * app/faq/page.tsx
 *
 * The long-form FAQ at first light: fifteen index cards in a cabinet of four
 * labelled drawers. The questions and the rules for their wording are in
 * components/marketing/page/faq/questions.ts.
 */

export const metadata: Metadata = {
  title: "FAQ",
  description: "Straight answers about Evalative: what works today, what is planned, where the data will come from and how Evalative will make money.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const primary = buttonProps("gold", "dawn__key");
  return (
    <EveningPage hour="dawn">
      <EveningSection hour="dawn" photo="dawn" labelledBy="page-title">
        <PageOpener
          title="Frequently asked questions"
          onDark={false}
          lede={
            <p>
              Evalative is a working prototype. Every figure on the site is sample data on a fixed sample home, and anything
              not built yet is marked as planned.
            </p>
          }
        />
        <div className="photo-body">
          <FaqCatalogue>
            <section aria-labelledby="faq-end-title" className="faq-end">
              <div className="faq-end__text" data-quiet="">
                <h2 id="faq-end-title" className="solid" style={{ fontFamily: F.display, color: C.ink }}>
                  See a verdict on the sample home.
                </h2>
                <div className="faq-end__ways">
                  <Link href="/#demo" className={primary.className} style={primary.style}>
                    Try the sample demo
                  </Link>
                  <Link href="/demo-dashboard-pro" className="faq-end__link" style={{ fontFamily: F.sans, color: C.ink }}>
                    Explore the sample dashboards
                  </Link>
                </div>
              </div>
              <HouseSlot house="cottage" hour="dawn" className="faq-end__house" />
            </section>
          </FaqCatalogue>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
