import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { EMPTY_REQUEST_PREFS } from "@/lib/recommendations/request-prefs";
import {
  pickStartingEntry,
  planSeriesPicks,
  visibleSeriesPicks,
  type SeriesMember,
} from "@/lib/recommendations/series-picks";
import type { CandidateAnime } from "@/lib/recommendations/types";

function member(id: string, overrides: Partial<SeriesMember> = {}): SeriesMember {
  return {
    id,
    anilist_id: 1,
    format: "TV",
    season_year: 2013,
    status: "FINISHED",
    genres: ["Action"],
    episodes: 12,
    ...overrides,
  };
}

function candidate(
  entry: SeriesMember,
  seriesId: string | null,
  similarityScore: number,
): CandidateAnime {
  return { ...entry, seriesId, similarityScore } as CandidateAnime;
}

const s1 = member("s1", { anilist_id: 10, season_year: 2013 });
const s2 = member("s2", { anilist_id: 20, season_year: 2017 });
const s3 = member("s3", { anilist_id: 30, season_year: 2018 });
const movie = member("movie", { anilist_id: 5, format: "MOVIE", season_year: 2012, episodes: 1 });

describe("pickStartingEntry", () => {
  it("picks the earliest TV season over later seasons and older movies", () => {
    assert.equal(pickStartingEntry([s3, movie, s2, s1])?.id, "s1");
  });

  it("starts an ONA series with the ONA rather than its special", () => {
    const ona = member("ona", { format: "ONA", season_year: 2020 });
    const special = member("special", { format: "SPECIAL", season_year: 2019 });
    assert.equal(pickStartingEntry([special, ona])?.id, "ona");
  });

  it("prefers a released entry over an unreleased TV season", () => {
    const upcoming = member("upcoming", { status: "NOT_YET_RELEASED" });
    assert.equal(pickStartingEntry([upcoming, movie])?.id, "movie");
  });

  it("breaks ties by AniList id and handles an unknown year or format", () => {
    const noYear = member("no-year", { anilist_id: 1, season_year: null });
    const noFormat = member("no-format", { format: null, season_year: 1990 });
    const twin = member("twin", { anilist_id: 11 });
    assert.equal(pickStartingEntry([noFormat, noYear, twin, s1])?.id, "s1");
  });

  it("returns null for no members", () => {
    assert.equal(pickStartingEntry([]), null);
  });
});

describe("planSeriesPicks", () => {
  const members = new Map([["aot", [s1, s2, s3, movie]]]);

  it("collapses seasons into the first season with the best similarity", () => {
    const picks = planSeriesPicks(
      [candidate(s3, "aot", 0.9), candidate(s2, "aot", 0.8)],
      members,
      EMPTY_REQUEST_PREFS,
    );
    assert.deepEqual(picks, [
      { animeId: "s1", seriesId: "aot", similarityScore: 0.9, representsSeries: true },
    ]);
  });

  it("shows the best matching entry when the first season misses the request", () => {
    const picks = planSeriesPicks([candidate(movie, "aot", 0.7)], members, {
      ...EMPTY_REQUEST_PREFS,
      lengthBucket: "movie",
    });
    assert.equal(picks[0].animeId, "movie");
    assert.equal(picks[0].representsSeries, false);
  });

  it("falls back to the first season when nothing matches the request", () => {
    const picks = planSeriesPicks([candidate(s2, "aot", 0.7)], members, {
      ...EMPTY_REQUEST_PREFS,
      genres: ["Romance"],
    });
    assert.equal(picks[0].animeId, "s1");
  });

  it("never merges unmapped anime", () => {
    const picks = planSeriesPicks(
      [candidate(s1, null, 0.6), candidate(s2, null, 0.5)],
      new Map(),
      EMPTY_REQUEST_PREFS,
    );
    assert.deepEqual(
      picks.map((pick) => [pick.animeId, pick.representsSeries]),
      [["s1", false], ["s2", false]],
    );
  });

  it("keeps a one-entry series under its own title", () => {
    const [pick] = planSeriesPicks(
      [candidate(s2, "solo", 0.6)],
      new Map([["solo", [s2]]]),
      EMPTY_REQUEST_PREFS,
    );
    assert.deepEqual([pick.animeId, pick.representsSeries], ["s2", false]);
  });
});

describe("visibleSeriesPicks", () => {
  const rows = [
    { anime_id: "s2", series_id: "aot" },
    { anime_id: "solo", series_id: null },
    { anime_id: "s3", series_id: "aot" },
    { anime_id: "solo-2", series_id: null },
  ];

  it("keeps the first saved pick per series and every unmapped pick", () => {
    assert.deepEqual(
      visibleSeriesPicks(rows, []).map((row) => row.anime_id),
      ["s2", "solo", "solo-2"],
    );
  });

  it("hides the whole series when any saved season was dismissed", () => {
    assert.deepEqual(
      visibleSeriesPicks(rows, ["s3", "solo"]).map((row) => row.anime_id),
      ["solo-2"],
    );
  });
});
