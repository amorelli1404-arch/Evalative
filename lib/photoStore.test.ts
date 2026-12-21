import { expect, test } from "vitest";
import { MAX_PHOTO_FILE_BYTES, fittedSize, photoFileProblem } from "./photoStore";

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
