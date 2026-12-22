import type { Metadata } from "next";
import FrontDoor from "../../../components/marketing/page/about/FrontDoor";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your Evalative account.",
  alternates: { canonical: "/sign-in" },
};

export default function SignInPage() {
  return <FrontDoor form="sign-in" title="Log in to your account" house="colonial" />;
}
