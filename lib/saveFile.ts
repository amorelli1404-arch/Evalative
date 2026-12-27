/**
 * lib/saveFile.ts
 *
 * Saves a file the page made, through a link of its own.
 */

/** Some browsers read the file a moment after the click, so its address is not taken away at once. */
const RELEASE_AFTER_MS = 10_000;

export function saveFile(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), RELEASE_AFTER_MS);
}
