"use client";

/**
 * components/dashboard/guide/GuideInvitation.tsx
 *
 * One line above the open view that offers a newcomer the Quick guide. It is
 * asked once: an answer here counts on the website too, and the other way
 * round (lib/firstVisit.ts). It takes its place before the page is painted,
 * so nothing moves down for it; only where that is impossible, on a page
 * drawn without the server or after the house entrance, does it open gently.
 * The first page offers the tour itself, among the other ways to begin, so
 * the line stays away there.
 */

import { useEffect, useId, useRef, useState } from "react";
import { GUIDE_SEEN_KEY } from "../../../lib/decisionGuide";
import { TOUR_INVITE, TOUR_INVITE_KEY, rememberInvite, shouldInvite } from "../../../lib/firstVisit";
import { Collapse } from "../motion";
import { browserStore } from "../usePersistedAssumptions";
import styles from "./quickGuide.module.css";

const SHOWN_EARLY = "data-tour-invite";

/** shouldInvite(), as a line of script in the page, for an address that names another view than the first page. Whatever it decides, the component decides again. */
const EARLY_SCRIPT =
  `try{if(/[?&]view=(?!home(&|$))/.test(location.search)&&localStorage.getItem('${TOUR_INVITE_KEY}')===null&&localStorage.getItem('${GUIDE_SEEN_KEY}')===null)` +
  `document.documentElement.setAttribute('${SHOWN_EARLY}','')}catch(e){}`;

interface InvitationProps {
  onStart: () => void;
  onDismiss: () => void;
}

function Invitation({ onStart, onDismiss }: InvitationProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={styles.invitation}>
      <p id={id}><strong>{TOUR_INVITE.question}</strong> {TOUR_INVITE.offer}</p>
      <div className={styles.actions}>
        <button type="button" onClick={onStart} className={`${styles.action} ${styles.start}`}>{TOUR_INVITE.start}</button>
        <button type="button" onClick={onDismiss} className={styles.action}>{TOUR_INVITE.dismiss}</button>
      </div>
    </section>
  );
}

/** Calls back once `element` can be reached: the page is inert while the house entrance plays over it. */
function whenReachable(element: Element, callback: () => void): () => void {
  let observer: MutationObserver | null = null;
  const check = () => {
    const covered = element.closest("[inert]");
    observer?.disconnect();
    if (covered === null) return callback();
    observer = new MutationObserver(check);
    return observer.observe(covered, { attributes: true, attributeFilter: ["inert"] });
  };
  // The entrance covers the page in the same moment this one arrives.
  const frame = window.requestAnimationFrame(check);
  return () => {
    window.cancelAnimationFrame(frame);
    observer?.disconnect();
  };
}

/** Null until the browser has been asked; the page from the server cannot know. */
function useInvitation(hasStarted: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [isOffered, setIsOffered] = useState<boolean | null>(null);
  useEffect(() => {
    if (!shouldInvite(browserStore)) return setIsOffered(false);
    setIsOffered(document.documentElement.hasAttribute(SHOWN_EARLY) && ref.current?.closest("[inert]") === null);
    return ref.current ? whenReachable(ref.current, () => setIsOffered(shouldInvite(browserStore))) : undefined;
  }, []);
  // Not sooner: until the line is drawn in its place, this is what keeps the space.
  useEffect(() => { if (isOffered !== null) document.documentElement.removeAttribute(SHOWN_EARLY); }, [isOffered]);
  return { ref, isOffered: isOffered === null ? null : isOffered && !hasStarted, close: () => setIsOffered(false) };
}

/** `run` counts the starts of the guide, from here or from its button. `onDismissed` gives the keyboard a new place. */
export default function GuideInvitation({ isHere, run, onStart, onDismissed }: { /** False on the first page. */ isHere: boolean; run: number; onStart: () => void; onDismissed: () => void }) {
  const { ref, isOffered, close } = useInvitation(run > 0);
  const dismiss = () => {
    rememberInvite(browserStore, "dismissed");
    close();
    onDismissed();
  };
  const line = <Invitation onStart={onStart} onDismiss={dismiss} />;
  return (
    <div ref={ref} className="no-print px-4 md:px-6 lg:px-0">
      {isOffered === null ? (
        <>
          <script dangerouslySetInnerHTML={{ __html: EARLY_SCRIPT }} />
          <div className={styles.early}><div className={styles.space}>{line}</div></div>
        </>
      ) : (
        <Collapse isOpen={isOffered && isHere}><div className={styles.space}>{line}</div></Collapse>
      )}
    </div>
  );
}
