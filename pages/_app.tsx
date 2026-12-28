import type { AppProps } from "next/app";
import "../components/dashboard/paper.css";
import "../components/client/client-page.css";
import "../components/inquiry/contact-form.css";

/**
 * pages/_app.tsx
 *
 * Two pages live under pages/, and both are for an agency's own clients: its
 * contact form, which opens inside other people's websites, and the private
 * link to a presentation. They have to be quick, and must not start the
 * sign-in service that app/layout.tsx puts around every page of the site itself.
 */
export default function ClientApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
