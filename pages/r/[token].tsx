import type { GetServerSideProps } from "next";
import localFont from "next/font/local";
import Head from "next/head";
import ClientPresentation from "../../components/client/ClientPresentation";

/**
 * pages/r/[token].tsx
 *
 * An approved listing presentation, for the client who was sent its private
 * link. No sign-in, header, footer or assistant is loaded here
 * (pages/_app.tsx). It stays out of search results, and the address, which is
 * the key, is not passed on to a site that is opened from it (next.config.js).
 */

// The paper's typeface, as app/layout.tsx names it. The copy that prints stands outside the page, so the name is set for all of it.
const inter = localFont({ src: "../../public/fonts/inter/Inter-latin.woff2", weight: "400 700", display: "swap" });

interface ClientPageProps {
  token: string;
}

export const getServerSideProps: GetServerSideProps<ClientPageProps> = async ({ params }) => ({
  props: { token: String(params?.token ?? "") },
});

export default function ClientPage({ token }: ClientPageProps) {
  return (
    <>
      <Head>
        <title>Listing presentation</title>
        <meta name="description" content="A listing presentation from your agent." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </Head>
      <style jsx global>{`:root { --font-inter: ${inter.style.fontFamily}; }`}</style>
      <ClientPresentation token={token} />
    </>
  );
}
