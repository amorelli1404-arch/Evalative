import type { Metadata } from "next";
import AuthPage from "../../../components/marketing/page/about/AuthPage";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Create a free Evalative account. No credit card needed.",
  alternates: { canonical: "/sign-up" },
};

export default function SignUpPage() {
  return (
    <AuthPage
      form="sign-up"
      title="Create your account"
      note="No card needed. An account doesn't add anything extra yet."
    />
  );
}
