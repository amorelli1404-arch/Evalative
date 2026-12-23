// lib/tourData.test.ts
//
// Chapter 05 ("See it in 3D") honesty check, build-spec §2.3 / WP-C.
// Recomputes both running-total tables from the capture JSONs
// (lib/__fixtures__/tour/, copied from the research media folder) and the
// penthouse item values in public/tours/tours.html, and fails if
// components/marketing/chapters/tourData.ts disagrees. Also checks that the
// stills show the tags their captions claim, at the final values.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BEATS,
  FILM_END,
  ROOMS,
  STILLS,
  TIME_MAP,
  TOTALS,
  TOUR_COPY,
  TOUR_CREDIT_TEXT,
  TOUR_DURATION,
  TOUR_FPS,
  TOUR_FRAMES,
  TOUR_ITEM_VALUES,
  WINDOW_OPEN_END,
  frameAt,
  frameMiddle,
  runningTotalAt,
  stepsReachedAt,
  stillCaption,
  stillIndexAt,
  tourSummary,
  tourTotalSentence,
  videoTimeAt,
  type TourCut,
} from "../components/marketing/chapters/tourData";
import { TOUR_HOME_COUNT } from "../components/marketing/tours/homes";

const ROOT = process.cwd();

interface Track {
  w: number;
  h: number;
  fps: number;
  frames: { t: number; items: number[][]; tag: string | null }[];
}

const readTrack = (name: string): Track => JSON.parse(readFileSync(join(ROOT, "lib/__fixtures__/tour", name), "utf8")) as Track;

const TRACKS: Record<TourCut, Track> = {
  landscape: readTrack("tour-track-1920x1080.json"),
  portrait: readTrack("tour-track-720x1280.json"),
};

const TOURS_HTML = readFileSync(join(ROOT, "public/tours/tours.html"), "utf8");

interface House {
  id: string;
  listing: { facts: string[] };
  items: { name: string; value: number; only?: string }[];
}

function readHouses(): House[] {
  return TOURS_HTML.split("\n")
    .filter((line) => line.startsWith('{"id": "'))
    .map((line) => JSON.parse(line.replace(/,\s*$/, "")) as House);
}

const PENTHOUSE = readHouses().find((h) => h.id === "penthouse");

/** First frame of each distinct tag, in order (a tag shown again later is not counted again). */
function firstAppearances(track: Track): { frame: number; item: string }[] {
  const seen = new Set<string>();
  const out: { frame: number; item: string }[] = [];
  track.frames.forEach((f, frame) => {
    if (f.tag && !seen.has(f.tag)) {
      seen.add(f.tag);
      out.push({ frame, item: f.tag });
    }
  });
  return out;
}

describe("tour data matches the capture and the /tours demo", () => {
  it("finds the penthouse home in tours.html", () => {
    expect(PENTHOUSE).toBeDefined();
    expect(readHouses()).toHaveLength(TOUR_HOME_COUNT);
  });

  it("uses the penthouse demo values for every tagged piece", () => {
    const values = new Map(PENTHOUSE!.items.map((i) => [i.name, i.value]));
    for (const [item, value] of Object.entries(TOUR_ITEM_VALUES)) {
      expect(values.get(item), item).toBe(value);
    }
  });

  for (const cut of ["landscape", "portrait"] as const) {
    it(`recomputes the ${cut} running-total table`, () => {
      const track = TRACKS[cut];
      expect(track.fps).toBe(TOUR_FPS);
      expect(track.frames).toHaveLength(TOUR_FRAMES);
      const values = new Map(PENTHOUSE!.items.map((i) => [i.name, i.value]));
      let running = 0;
      const expected = firstAppearances(track).map(({ frame, item }) => {
        const value = values.get(item);
        expect(value, `value for ${item}`).toBeTypeOf("number");
        running += value!;
        return { frame, item, value: value!, total: running, t: Math.round((frame / TOUR_FPS) * 100) / 100 };
      });
      expect(TOTALS[cut].map((s) => ({ frame: s.frame, item: s.item, value: s.value, total: s.total, t: s.t }))).toEqual(expected);
    });
  }

  it("states the two cuts' totals (landscape 11 / $65,900, portrait 10 / $63,000)", () => {
    expect(tourSummary("landscape")).toEqual({ count: 11, total: 65900 });
    expect(tourSummary("portrait")).toEqual({ count: 10, total: 63000 });
    expect(tourTotalSentence("landscape")).toBe("Demo: 11 pieces of furniture priced in one pass, totaling $65,900 in demo prices.");
    expect(tourTotalSentence("portrait")).toBe("Demo: 10 pieces of furniture priced in one pass, totaling $63,000 in demo prices.");
  });

  it("never counts a piece before its tag is on screen", () => {
    for (const cut of ["landscape", "portrait"] as const) {
      const firsts = firstAppearances(TRACKS[cut]);
      for (let frame = 0; frame < TOUR_FRAMES; frame++) {
        const v = frame / TOUR_FPS;
        const tagged = firsts.filter((f) => f.frame <= frame).length;
        expect(stepsReachedAt(cut, v), `${cut} frame ${frame}`).toBe(tagged);
      }
      // Just before the first tag: nothing counted.
      expect(runningTotalAt(cut, firsts[0].frame / TOUR_FPS - 0.001)).toBe(0);
      expect(runningTotalAt(cut, TOUR_DURATION)).toBe(tourSummary(cut).total);
    }
  });

  it("shows on each still the tag its caption names, at its final value", () => {
    const values = new Map(PENTHOUSE!.items.map((i) => [i.name, i.value]));
    for (const still of STILLS) {
      expect(TRACKS.landscape.frames[still.frame].tag, still.id).toBe(still.tag.item);
      expect(still.tag.value).toBe(values.get(still.tag.item));
      expect(still.alt).not.toMatch(/\$/);
    }
    expect(stillCaption(STILLS[0])).toBe("Living room: Cinema TV and media wall, demo price $7,900");
  });
});

describe("scroll map", () => {
  it("is increasing and ends just before the last frame", () => {
    for (let i = 1; i < TIME_MAP.length; i++) {
      expect(TIME_MAP[i][0]).toBeGreaterThan(TIME_MAP[i - 1][0]);
      expect(TIME_MAP[i][1]).toBeGreaterThan(TIME_MAP[i - 1][1]);
    }
    expect(videoTimeAt(0)).toBe(0);
    expect(videoTimeAt(0.14)).toBe(0);
    expect(WINDOW_OPEN_END).toBe(0.14);
    expect(videoTimeAt(0.543)).toBeCloseTo(6.0, 6);
    expect(videoTimeAt(0.601)).toBeCloseTo(7.7, 6);
    expect(videoTimeAt(FILM_END)).toBeCloseTo(TOUR_DURATION - 0.04, 6);
    expect(videoTimeAt(1)).toBeCloseTo(TOUR_DURATION - 0.04, 6);
  });

  it("gives the 6.0-7.7 s stretch half the scroll weight", () => {
    const rate = (a: number, b: number) => (videoTimeAt(b) - videoTimeAt(a)) / (b - a);
    const normal = rate(0.14, 0.543);
    const smear = rate(0.543, 0.601);
    expect(smear / normal).toBeGreaterThan(1.9); // seconds per unit of scroll: ~2x faster = half the scroll per second
  });

  it("never runs backwards, and never changes its speed from one picture to the next", () => {
    const step = 0.001;
    let before: number | null = null;
    for (let p = WINDOW_OPEN_END; p + step <= FILM_END; p += step) {
      const speed = (videoTimeAt(p + step) - videoTimeAt(p)) / step;
      expect(speed, `at ${p.toFixed(3)}`).toBeGreaterThan(0);
      if (before !== null) expect(Math.abs(speed / before - 1), `at ${p.toFixed(3)}`).toBeLessThan(0.08);
      before = speed;
    }
  });

  it("follows a map with only two points in a straight line", () => {
    expect(videoTimeAt(0.35, [[0.1, 0], [0.6, 10]])).toBeCloseTo(5, 9);
    expect(videoTimeAt(0.225, [[0.1, 0], [0.6, 10]])).toBeCloseTo(2.5, 9);
  });

  it("seeks into the frame it means, before the end of the film", () => {
    for (let frame = 0; frame < TOUR_FRAMES; frame++) expect(frameAt(frameMiddle(frame))).toBe(frame);
    expect(frameMiddle(frameAt(videoTimeAt(1)))).toBeLessThan(TOUR_DURATION - 0.02);
    // A room's name comes with the first picture of the room, not a picture late.
    for (const room of ROOMS) expect(frameMiddle(frameAt(room.at))).toBeGreaterThanOrEqual(room.at);
  });

  it("walks the rooms in order and keeps the living still through the window lounge", () => {
    expect(ROOMS.map((r) => r.name)).toEqual(["Living room", "Window lounge", "Dining", "Kitchen"]);
    expect(STILLS[stillIndexAt(0)].id).toBe("living");
    expect(STILLS[stillIndexAt(6)].id).toBe("living");
    expect(STILLS[stillIndexAt(8)].id).toBe("dining");
    expect(STILLS[stillIndexAt(12)].id).toBe("kitchen");
  });
});

describe("chapter 05 copy stays honest", () => {
  const ownCopy = [
    ...BEATS.map((b) => b.text),
    ...Object.values(TOUR_COPY).map((v) => (typeof v === "function" ? v(11) : Array.isArray(v) ? v.join(" ") : String(v))),
    ...STILLS.map((s) => `${s.alt} ${stillCaption(s)}`),
  ].join("\n");

  it("never calls the concept home a scan, a real home or an American home, and never 'live'", () => {
    expect(ownCopy).not.toMatch(/\bscan\b|real home|American home|\blive\b/i);
  });

  it("frames the film as a demo on a computer-generated concept home", () => {
    expect(BEATS[0].text).toMatch(/demo/i);
    expect(ownCopy).toMatch(/concept home/i);
    expect(ownCopy).toMatch(/computer-generated/i);
    expect(TOUR_COPY.totalCaption).toBe("Demo furniture total");
    expect(TOUR_COPY.cornerLabel).toBe("Demo prices, concept home");
  });

  it("credits Gezin Studio under CC BY 4.0 and notes the changes", () => {
    expect(TOUR_CREDIT_TEXT).toContain("Gezin Studio");
    expect(TOUR_CREDIT_TEXT).toContain("CC BY 4.0");
    expect(TOUR_CREDIT_TEXT).toContain("superspl.at/scene/79758e9e");
    expect(TOUR_CREDIT_TEXT).toMatch(/edits by Evalative/);
  });

  it("tours.html no longer calls the Residence a 3D scan", () => {
    expect(TOURS_HTML).not.toContain("3D scan by Gezin");
    expect(TOURS_HTML).not.toContain("each is a real 3D scan");
    expect(PENTHOUSE!.listing.facts).toContain("Computer-generated 3D scene by Gezin Studio");
  });
});
