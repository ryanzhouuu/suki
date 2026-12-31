import assert from "node:assert/strict";
import { before, beforeEach, describe, it, mock } from "node:test";

import { EMPTY_REQUEST_PREFS } from "@/lib/recommendations/request-prefs";
import type { CandidateAnime } from "@/lib/recommendations/types";

let memberRows: object[] = [];
let animeRows: object[] = [];
let memberError: { message: string } | null = null;
let animeError: { message: string } | null = null;
let reads: { table: string; ids: string[] }[] = [];

mock.module("@/lib/supabase/admin", {
  namedExports: {
    createAdminClient: () => ({
      from: (table: string) => ({
        select: () => ({
          in: async (_column: string, ids: string[]) => {
            reads.push({ table, ids });
            return table === "anime"
              ? { data: animeRows, error: animeError }
              : { data: memberRows, error: memberError };
          },
        }),
      }),
    }),
  },
});

let collapse: typeof import("@/lib/recommendations/series-candidates").collapseCandidatesToSeries;

before(async () => {
  ({ collapseCandidatesToSeries: collapse } = await import(
    "@/lib/recommendations/series-candidates"
  ));
});

beforeEach(() => {
  memberRows = [];
  animeRows = [];
  memberError = null;
  animeError = null;
  reads = [];
});

function anime(id: string, season_year: number) {
  return {
    id,
    anilist_id: season_year,
    format: "TV",
    season_year,
    status: "FINISHED",
    genres: [],
    episodes: 12,
  };
}

function candidate(id: string, year: number, seriesId: string | null, similarityScore: number) {
  return { ...anime(id, year), seriesId, similarityScore } as unknown as CandidateAnime;
}

function mapped(series_id: string, title: string, entry: object) {
  return { series_id, series: { canonical_title: title }, anime: entry };
}

describe("collapseCandidatesToSeries", () => {
  it("loads a first season that was not itself a candidate", async () => {
    memberRows = [
      mapped("aot", "Attack on Titan", anime("s1", 2013)),
      mapped("aot", "Attack on Titan", anime("s2", 2017)),
    ];
    animeRows = [anime("s1", 2013)];

    const result = await collapse([candidate("s2", 2017, "aot", 0.9)], EMPTY_REQUEST_PREFS);

    assert.equal(result.length, 1);
    assert.equal(result[0].id, "s1");
    assert.equal(result[0].seriesId, "aot");
    assert.equal(result[0].seriesTitle, "Attack on Titan");
    assert.equal(result[0].similarityScore, 0.9);
    assert.deepEqual(reads.at(-1), { table: "anime", ids: ["s1"] });
  });

  it("does not query when every candidate is unmapped", async () => {
    const result = await collapse([candidate("solo", 2020, null, 0.5)], EMPTY_REQUEST_PREFS);
    assert.equal(result[0].id, "solo");
    assert.equal(result[0].seriesTitle, null);
    assert.deepEqual(reads, []);
  });

  it("splits large series lookups into batches", async () => {
    const candidates = Array.from({ length: 120 }, (_, i) =>
      candidate(`a${i}`, 2000, `series-${i}`, 1 - i / 200),
    );
    const result = await collapse(candidates, EMPTY_REQUEST_PREFS);
    assert.equal(result.length, 120);
    assert.deepEqual(reads.map((read) => read.ids.length), [50, 50, 20]);
  });

  it("propagates lookup failures", async () => {
    memberError = { message: "members failed" };
    await assert.rejects(
      collapse([candidate("s2", 2017, "aot", 0.9)], EMPTY_REQUEST_PREFS),
      /members failed/,
    );

    memberError = null;
    memberRows = [
      mapped("aot", "Attack on Titan", anime("s1", 2013)),
      mapped("aot", "Attack on Titan", anime("s2", 2017)),
    ];
    animeError = { message: "anime failed" };
    await assert.rejects(
      collapse([candidate("s2", 2017, "aot", 0.9)], EMPTY_REQUEST_PREFS),
      /anime failed/,
    );
  });
});
