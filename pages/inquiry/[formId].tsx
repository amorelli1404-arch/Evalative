import type { GetServerSideProps } from "next";
import Head from "next/head";
import ContactForm from "../../components/inquiry/ContactForm";

/**
 * pages/inquiry/[formId].tsx
 *
 * The contact form of one agency, for its clients: on its own, or inside a
 * page of the agency's website. No header, footer, assistant or sign-in is
 * loaded here (pages/_app.tsx), and it stays out of search results.
 */

interface InquiryFormPageProps {
  formId: string;
}

export const getServerSideProps: GetServerSideProps<InquiryFormPageProps> = async ({ params }) => ({
  props: { formId: String(params?.formId ?? "") },
});

export default function InquiryFormPage({ formId }: InquiryFormPageProps) {
  return (
    <>
      <Head>
        <title>Contact form</title>
        <meta name="description" content="Send a message to the agency." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <ContactForm formId={formId} />
    </>
  );
}
