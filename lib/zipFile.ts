/**
 * lib/zipFile.ts
 *
 * Puts several text files into one ZIP file, stored as they are, without
 * compression. Small enough that the dashboard needs no package for it.
 *
 * A ZIP file is each file with a header in front, then a list of all of them
 * (the central directory), then where that list starts. Every number in it is
 * written with its lowest byte first.
 */

export interface TextFile {
  name: string;
  text: string;
}

const LOCAL_HEADER = 0x04034b50;
const DIRECTORY_ENTRY = 0x02014b50;
const DIRECTORY_END = 0x06054b50;
const VERSION = 20;
/** Says that the names are UTF-8. */
const UTF8_NAMES = 0x0800;
const STORED = 0;
/** The format counts years from here. */
const FIRST_YEAR = 1980;

const CRC_TABLE: readonly number[] = Array.from({ length: 256 }, (_, start) => {
  let value = start;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value >>> 0;
});

/** The checksum an unzip program compares each file with. */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const two = (value: number): number[] => [value & 0xff, (value >>> 8) & 0xff];
const four = (value: number): number[] => [...two(value & 0xffff), ...two(value >>> 16)];

/** Time and date in two bytes each, in steps of two seconds. */
function stampOf(at: Date): number[] {
  const time = (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1);
  const day = (Math.max(0, at.getFullYear() - FIRST_YEAR) << 9) | ((at.getMonth() + 1) << 5) | at.getDate();
  return [...two(time), ...two(day)];
}

interface Entry {
  name: Uint8Array;
  content: Uint8Array;
  /** What the file's own header and its line in the directory both say. */
  facts: number[];
  offset: number;
}

const NAME_START = 30;
const sizeOf = (entry: Entry): number => NAME_START + entry.name.length + entry.content.length;

function entriesOf(files: readonly TextFile[], modified: Date): Entry[] {
  const encoder = new TextEncoder();
  return files.reduce<Entry[]>((entries, file) => {
    const last = entries[entries.length - 1];
    const name = encoder.encode(file.name);
    const content = encoder.encode(file.text);
    const facts = [
      ...two(VERSION), ...two(UTF8_NAMES), ...two(STORED), ...stampOf(modified),
      ...four(crc32(content)), ...four(content.length), ...four(content.length), ...two(name.length), ...two(0),
    ];
    return [...entries, { name, content, facts, offset: last === undefined ? 0 : last.offset + sizeOf(last) }];
  }, []);
}

/** Its line in the directory: no comment, on disk 0, with no attributes, and where the file starts. */
const directoryLine = ({ facts, offset }: Entry): Uint8Array =>
  Uint8Array.from([...four(DIRECTORY_ENTRY), ...two(VERSION), ...facts, ...two(0), ...two(0), ...two(0), ...four(0), ...four(offset)]);

/** `modified` is the time shown beside each file. */
export function zipFiles(files: readonly TextFile[], modified: Date): Blob {
  const entries = entriesOf(files, modified);
  const contents = entries.flatMap((entry) => [Uint8Array.from([...four(LOCAL_HEADER), ...entry.facts]), entry.name, entry.content]);
  const directory = entries.flatMap((entry) => [directoryLine(entry), entry.name]);
  const directoryStart = entries.reduce((total, entry) => total + sizeOf(entry), 0);
  const directorySize = directory.reduce((total, part) => total + part.length, 0);
  const end = Uint8Array.from([
    ...four(DIRECTORY_END), ...two(0), ...two(0), ...two(entries.length), ...two(entries.length), ...four(directorySize), ...four(directoryStart), ...two(0),
  ]);
  return new Blob([...contents, ...directory, end], { type: "application/zip" });
}
