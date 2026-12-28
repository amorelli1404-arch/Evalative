import type { AppProps } from "next/app";
import "../components/inquiry/contact-form.css";

/**
 * pages/_app.tsx
 *
 * Only an agency's contact form lives under pages/. It opens inside other
 * people's websites, where it has to be quick and must not start the sign-in
 * service that app/layout.tsx puts around every page of the site itself.
 */
export default function ContactFormApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
