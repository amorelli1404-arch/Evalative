"use client";

/**
 * components/dashboard/SectionErrorBoundary.tsx
 *
 * Keeps one failing section from blanking the whole workspace. If a section
 * throws while rendering -- an unexpected data shape, a map that will not
 * start, a section file that failed to download -- the sidebar, the other
 * sections and the user's typed-in numbers stay as they are, and this shows
 * the shared error state with a working "Try again" in the section's place.
 *
 * React only supports error boundaries as class components, which is why
 * this is the one class in the dashboard.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorState } from "./states";

const DEFAULT_MESSAGE = "This section could not be displayed.";
const CHUNK_MESSAGE = "This section could not be downloaded. Check your connection and try again.";

/** A lazily loaded section whose file failed to download (offline, or a new version was deployed). */
export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "ChunkLoadError" || /Loading chunk [\w-]+ failed/i.test(error.message);
}

interface SectionErrorBoundaryProps {
  children: ReactNode;
  /** Sentence shown when the section fails. Defaults to a generic one. */
  message?: string;
  /** Told about the failure, e.g. to report it. Optional. */
  onError?: (error: Error, info: ErrorInfo) => void;
  /** Runs when the user asks to try again, before the section is rendered again. */
  onRetry?: () => void;
}

interface SectionErrorBoundaryState {
  error: Error | null;
}

export default class SectionErrorBoundary extends Component<SectionErrorBoundaryProps, SectionErrorBoundaryState> {
  state: SectionErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): SectionErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info);
  }

  handleRetry = (): void => {
    const { error } = this.state;
    this.props.onRetry?.();
    // A failed download stays failed for the life of the page, so only a
    // reload can fetch the section again. Typed-in numbers are saved in
    // this browser and survive it.
    if (isChunkLoadError(error)) {
      window.location.reload();
      return;
    }
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    const message = isChunkLoadError(error) ? CHUNK_MESSAGE : this.props.message ?? DEFAULT_MESSAGE;
    return <ErrorState message={message} onRetry={this.handleRetry} />;
  }
}
