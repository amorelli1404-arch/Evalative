/** Text from a data source, ending in exactly one full stop whether or not the source supplied one. */
export function endSentence(text: string): string {
  return `${text.trim().replace(/\.+$/, "")}.`;
}
