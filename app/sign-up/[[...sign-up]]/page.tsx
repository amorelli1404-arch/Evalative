import type { Metadata } from "next";
import AuthPage from "../../../components/marketing/page/about/AuthPage";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Create an Evalative account to open the dashboard for real estate agents. A plan for your agency starts with a demo.",
  alternates: { canonical: "/sign-up" },
};

export default function SignUpPage() {
  return (
    <AuthPage
      form="sign-up"
      title="Create your account"
      note="An account opens the dashboard."
    />
  );
}
