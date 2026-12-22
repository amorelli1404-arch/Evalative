// components/marketing/page/about/FrontDoor.tsx
//
// Sign-in and sign-up: a cube house with its lights on, above the city at night
// (a photo with no other house in it), and the form as the sheet at its front
// door. Quick to use: the form is on the first screen everywhere, its place is
// kept from the start (auth.css), and the storm blows around it.

import Link from "next/link";
import LineReveal from "../../motion/LineReveal";
import HouseSlot from "../../voxels/HouseSlot";
import type { HouseName } from "../../voxels/names";
import EveningPage, { EveningSection } from "../EveningPage";
import ClerkForm from "./ClerkForm";
import "../auth.css";

export interface FrontDoorProps {
  form: "sign-in" | "sign-up";
  title: string;
  house: HouseName;
  /** What an account is today, in front of the way in without one. */
  note?: string;
}

export default function FrontDoor({ form, title, house, note }: FrontDoorProps) {
  return (
    <EveningPage hour="night">
      <EveningSection hour="night" photo="city" labelledBy="page-title" className="door">
        <div className="photo-open door__open">
          <div className="door__in">
            <h1 id="page-title" tabIndex={-1} data-page-title="" data-quiet="" className="solid door__title">
              <LineReveal text={title} />
            </h1>
            {/* Turned so that its front door faces the sheet. */}
            <HouseSlot house={house} hour="night" yaw={1.04} early className="door__house" />
            <div className="paper door__sheet" data-quiet="">
              <div className="door__form" data-form={form}>
                <ClerkForm form={form} />
              </div>
              <hr className="groove" />
              <p className="door__note">
                {note ? `${note} ` : ""}
                Just looking? The <Link href="/demo-dashboard-pro">sample dashboards</Link> are open without an account.
              </p>
            </div>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
