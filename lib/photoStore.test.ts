import { afterEach, describe, expect, test, vi } from "vitest";
import {
  MAX_GALLERY_PHOTOS,
  MAX_PHOTO_FILE_BYTES,
  deletePropertyPhotos,
  fittedSize,
  parseGallery,
  photoFileProblem,
  readGallery,
  readPhoto,
  roomPhotoKey,
  writeGallery,
  writePhoto,
  type GalleryPhoto,
} from "./photoStore";

test("accepts ordinary photos and explains refusals", () => {
  expect(photoFileProblem({ type: "image/jpeg", size: 1000 })).toBeNull();
  expect(photoFileProblem({ type: "image/svg+xml", size: 1000 })).toMatch(/JPEG/);
  expect(photoFileProblem({ type: "image/png", size: MAX_PHOTO_FILE_BYTES + 1 })).toMatch(/20 MB/);
});

test("shrinks to fit without distorting or enlarging", () => {
  expect(fittedSize(2800, 1400)).toEqual({ width: 1400, height: 700 });
  expect(fittedSize(600, 400)).toEqual({ width: 600, height: 400 });
  expect(fittedSize(10000, 2)).toEqual({ width: 1400, height: 1 });
});

const photo = (id: string, caption = ""): GalleryPhoto => ({ id, caption, blob: new Blob([id], { type: "image/jpeg" }) });

describe("parseGallery", () => {
  test("drops damaged and repeated entries and keeps the rest", () => {
    const good = photo("a", "Front");

    const parsed = parseGallery([good, null, 7, { id: "b", caption: "no picture" }, { ...photo(""), id: "" }, { ...good }, { id: "c", blob: good.blob }]);

    expect(parsed).toEqual([good, { id: "c", caption: "", blob: good.blob }]);
  });

  test("caps the list and reads anything else as empty", () => {
    const many = Array.from({ length: MAX_GALLERY_PHOTOS + 3 }, (_, index) => photo(`p${index}`));

    expect(parseGallery(many)).toHaveLength(MAX_GALLERY_PHOTOS);
    expect(parseGallery(undefined)).toEqual([]);
    expect(parseGallery(new Blob(["x"]))).toEqual([]);
  });
});

/** Just enough of IndexedDB for one store with out-of-line keys. */
function fakeIndexedDb(data: Map<string, unknown>) {
  const objectStore = {
    get: (key: string) => ({ result: data.get(key) }),
    put: (value: unknown, key: string) => { data.set(key, value); return { result: key }; },
    delete: (key: string | { from: string; to: string }) => {
      Array.from(data.keys()).filter((stored) => (typeof key === "string" ? stored === key : stored >= key.from && stored <= key.to)).forEach((stored) => data.delete(stored));
      return { result: undefined };
    },
  };
  const db = {
    close: () => undefined,
    transaction: () => {
      const transaction: { oncomplete?: () => void; objectStore: () => typeof objectStore } = { objectStore: () => objectStore };
      queueMicrotask(() => transaction.oncomplete?.());
      return transaction;
    },
  };
  return {
    open: () => {
      const request: { result: typeof db; onsuccess?: () => void } = { result: db };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
}

describe("photos kept for one property", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("every photo of a home goes with it, and another home's stay", async () => {
    const data = new Map<string, unknown>();
    vi.stubGlobal("window", { indexedDB: fakeIndexedDb(data) });
    vi.stubGlobal("IDBKeyRange", { bound: (from: string, to: string) => ({ from, to }) });
    const cover = photo("cover").blob;
    for (const id of ["local-a", "local-b"]) {
      await writePhoto(id, cover);
      await writePhoto(roomPhotoKey(id, "before"), cover);
      await writePhoto(roomPhotoKey(id, "after"), cover);
      await writePhoto(`${id}:project:p1:before`, cover);
      expect(await writeGallery(id, [photo("g", id)])).toBe(true);
    }

    expect(data.size).toBe(10);
    expect((await readGallery("local-a"))[0].caption).toBe("local-a");
    expect(await readPhoto("local-a")).toBe(cover);
    expect(await deletePropertyPhotos("local-a")).toBe(true);

    expect(data.size).toBe(5);
    expect(await readPhoto("local-a")).toBeNull();
    expect(await readGallery("local-a")).toEqual([]);
    expect(await readGallery("local-b")).toHaveLength(1);
  });

  test("a browser that blocks the store gives an empty gallery and says false", async () => {
    vi.stubGlobal("window", { indexedDB: { open: () => { throw new Error("blocked"); } } });

    expect(await readGallery("local-a")).toEqual([]);
    expect(await writeGallery("local-a", [photo("g")])).toBe(false);
    expect(await deletePropertyPhotos("local-a")).toBe(false);
  });
});
