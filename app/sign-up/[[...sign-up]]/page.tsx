import type { Metadata } from "next";
import AuthPage from "../../../components/marketing/page/about/AuthPage";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Create a free Evalative account. No card needed; evaluations run on the public sample demo for now.",
  alternates: { canonical: "/sign-up" },
};

export default function SignUpPage() {
  return (
    <AuthPage
      form="sign-up"
      title="Create your account"
      note="No card needed. Evaluations still run on the public sample demo, and plan limits aren't enforced yet."
    />
  );
}
