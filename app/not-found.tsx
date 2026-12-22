import type { Metadata } from "next";
import Link from "next/link";
import EveningPage, { EveningSection } from "../components/marketing/page/EveningPage";
import EmptyLot from "../components/marketing/page/about/EmptyLot";
import LineReveal from "../components/marketing/motion/LineReveal";
import { buttonProps } from "../components/marketing/ui";
import HouseSlot from "../components/marketing/voxels/HouseSlot";
import "../components/marketing/page/about.css";

/**
 * app/not-found.tsx
 *
 * Every address without a page: an empty lot between two lit houses, staked
 * out, with its number on the board. What happened and the ways out are in
 * plain words above it.
 */

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <EveningPage hour="deep">
      <EveningSection hour="deep" photo="independence" labelledBy="page-title" className="nowhere">
        <div className="photo-open nowhere__open">
          <div className="nowhere__text" data-quiet="">
            <h1 id="page-title" tabIndex={-1} data-page-title="" className="solid nowhere__title">
              <LineReveal text="This lot is empty" />
            </h1>
            <p>There is no page at this address. The link may be out of date, or the address may have a typo.</p>
            <div className="nowhere__ways">
              <Link href="/" {...buttonProps("gold")}>
                Go to the homepage
              </Link>
              <Link href="/#demo" {...buttonProps("outlineDark")}>
                Try the sample
              </Link>
              <Link href="/pricing" {...buttonProps("outlineDark")}>
                See plans and pricing
              </Link>
            </div>
          </div>
          <div className="nowhere__street">
            <HouseSlot house="farmhouse" hour="night" early className="nowhere__house" />
            <EmptyLot />
            <HouseSlot house="victorian" hour="night" early className="nowhere__house nowhere__house--next" />
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
