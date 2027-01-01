"use client";

/**
 * components/client/ClientPresentation.tsx
 *
 * What a client sees behind a private link: the presentation on white paper,
 * the same as the agent prints, with one button to print it or keep it.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { openPresentationLink, type SharedPresentation, type SharedResult } from "../../lib/presentationLink";
import { PaperAgencyContext } from "../dashboard/PaperBrand";
import PresentationPaper, { PresentationPrintLayer } from "../dashboard/presentation/PresentationPaper";

const lastDay = (time: string): string => new Date(time).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

function Message({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <main className="client">
      <div className="client__message" role="status">
        <h1>{title}</h1>
        <p>{children}</p>
        {action}
      </div>
    </main>
  );
}

function Presentation({ shared: { document: report, agency, expires_at: expiresAt } }: { shared: SharedPresentation }) {
  const [isPrinting, setIsPrinting] = useState(false);
  const finish = useCallback(() => setIsPrinting(false), []);
  return (
    <PaperAgencyContext.Provider value={agency}>
      <main className="client">
        <div className="client__bar">
          <h1 className="client__unseen">Listing presentation for {report.address}</h1>
          <p>This link works until {lastDay(expiresAt)}.</p>
          <button type="button" className="client__button" onClick={() => setIsPrinting(true)}>Print or save as PDF</button>
        </div>
        <div className="client__sheet"><PresentationPaper report={report} /></div>
      </main>
      {isPrinting && <PresentationPrintLayer report={report} onDone={finish} />}
    </PaperAgencyContext.Provider>
  );
}

export default function ClientPresentation({ token }: { token: string }) {
  const [result, setResult] = useState<SharedResult | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    setResult(null);
    void openPresentationLink(token).then((answer) => { if (isCurrent) setResult(answer); });
    return () => { isCurrent = false; };
  }, [token, turn]);

  if (result === null) return <Message title="Listing presentation">Opening…</Message>;
  if (result.status === "gone") return <Message title="This link does not work">It may have expired or been turned off. Ask your agent for a new one.</Message>;
  if (result.status !== "open") {
    return <Message title="The presentation could not be loaded" action={<button type="button" className="client__button" onClick={() => setTurn((now) => now + 1)}>Try again</button>}>{result.status === "refused" ? result.reason : "Check your connection, then try again."}</Message>;
  }
  return <Presentation shared={result.shared} />;
}
