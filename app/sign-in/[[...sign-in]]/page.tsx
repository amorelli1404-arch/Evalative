import type { Metadata } from "next";
import AuthPage from "../../../components/marketing/page/about/AuthPage";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your Evalative account.",
  alternates: { canonical: "/sign-in" },
};

export default function SignInPage() {
  return <AuthPage form="sign-in" title="Log in to your account" />;
}
