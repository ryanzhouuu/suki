import assert from "node:assert/strict";
import { before, beforeEach, describe, it, mock } from "node:test";

import { DEFAULT_COLLABORATIVE_RECOMMENDATION_PREFS } from "@/lib/recommendations/collaborative-types";
import { EMPTY_REQUEST_PREFS } from "@/lib/recommendations/request-prefs";

type Row = Record<string, unknown>;

function anime(id: string, format: string, season_year: number, episodes: number) {
  return {
    id,
    anilist_id: season_year,
    english_title: id,
    format,
    season_year,
    episodes,
    status: "FINISHED",
    genres: ["Action"],
  };
}

const s1 = anime("Show", "TV", 2013, 25);
const s2 = anime("Show 2", "TV", 2017, 12);
const movie = anime("Show Movie", "MOVIE", 2014, 1);
const solo = anime("Solo", "TV", 2020, 12);
const catalog = [s1, s2, movie, solo];

let inserted: Row[] = [];
let savedRows: Row[] = [];
let dismissed: string[] = [];

/** Chainable stand-in for the tables both generators and queries touch. */
function client() {
  return {
    from(table: string) {
      let ids: string[] = [];
      const result = () => {
        if (table === "recommendation_runs") return { data: { id: "run" }, error: null };
        if (table === "recommendations") return { data: savedRows, error: null };
        if (table === "anime") {
          return { data: catalog.filter((row) => ids.includes(row.id)), error: null };
        }
        return {
          data: [s1, s2, movie].map((entry) => ({
            series_id: "show",
            series: { canonical_title: "The Show" },
            anime: entry,
          })),
          error: null,
        };
      };
      const query: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve),
        in: (_column: string, values: string[]) => {
          ids = values;
          return query;
        },
        insert: (rows: Row | Row[]) => {
          if (table === "recommendations") inserted = rows as Row[];
          return query;
        },
      };
      for (const method of ["select", "eq", "order", "limit", "single", "maybeSingle"]) {
        query[method] = () => query;
      }
      return query;
    },
  };
}

const profile = {
  userId: "viewer",
  inputHash: "hash",
  profileText: "",
  signals: {
    topRankedSeries: [],
    comparisonWinners: [],
    comparisonLosers: [],
    completedTitles: [],
    watchingTitles: [],
    droppedTitles: [],
    topGenres: ["Action"],
    topFormats: [],
    topSources: [],
    avoidGenres: [],
  },
};

const vectorCandidates = async () => [
  { ...s2, seriesId: "show", similarityScore: 0.9 },
  { ...movie, seriesId: "show", similarityScore: 0.85 },
  { ...solo, seriesId: null, similarityScore: 0.6 },
];

function stub(path: string, namedExports: Record<string, unknown>) {
  mock.module(path, { namedExports });
}

stub("@/lib/supabase/admin", { createAdminClient: client });
stub("@/lib/supabase/server", { createClient: async () => client() });
stub("@/lib/friends/queries", { getFriendshipBetween: async () => ({ id: "f" }) });
stub("@/lib/friends/relationship", { assertAcceptedFriends: () => undefined });
stub("@/lib/recommendations/candidates", {
  getVectorCandidates: vectorCandidates,
  getVectorCandidatesForEmbedding: vectorCandidates,
});
stub("@/lib/recommendations/dismissed", { getDismissedAnimeIds: async () => dismissed });
stub("@/lib/recommendations/embedding-provider", {
  isEmbeddingConfigured: () => true,
  createEmbeddingProvider: () => ({ embed: async () => [[1, 0]] }),
});
stub("@/lib/recommendations/exclusions", {
  getRecommendationExclusions: async () => ({}),
  getCollaborativeRecommendationExclusions: async () => ({}),
});
stub("@/lib/recommendations/taste-profile", { buildTasteProfile: async () => profile });
stub("@/lib/recommendations/taste-embedding", { upsertUserTasteEmbedding: async () => [1, 0] });

let generate: typeof import("@/lib/recommendations/generate").generateRecommendations;
let generateShared: typeof import("@/lib/recommendations/collaborative-generate").generateCollaborativeRecommendations;
let queries: typeof import("@/lib/recommendations/queries");

before(async () => {
  ({ generateRecommendations: generate } = await import("@/lib/recommendations/generate"));
  ({ generateCollaborativeRecommendations: generateShared } = await import(
    "@/lib/recommendations/collaborative-generate"
  ));
  queries = await import("@/lib/recommendations/queries");
});

beforeEach(() => {
  inserted = [];
  savedRows = [];
  dismissed = [];
});

/** What was saved, as [entry id, series name shown] pairs. */
function savedPicks() {
  return inserted.map((row) => [
    row.anime_id,
    (row.explanation_details as { seriesTitle?: string }).seriesTitle,
  ]);
}

describe("series-level generation", () => {
  it("saves one personal pick per series, starting at the first season", async () => {
    await generate("viewer", { force: true });
    assert.deepEqual(savedPicks(), [["Show", "The Show"], ["Solo", undefined]]);
  });

  it("saves the movie under its own title when a movie was requested", async () => {
    await generate("viewer", {
      force: true,
      prefs: { ...EMPTY_REQUEST_PREFS, lengthBucket: "movie" },
    });
    assert.deepEqual(savedPicks(), [["Show Movie", undefined]]);
  });

  it("saves one friend pick per series", async () => {
    await generateShared("viewer", "friend", {
      force: true,
      prefs: DEFAULT_COLLABORATIVE_RECOMMENDATION_PREFS,
    });
    assert.deepEqual(savedPicks(), [["Show", "The Show"], ["Solo", undefined]]);
  });
});

describe("reading saved picks", () => {
  beforeEach(() => {
    savedRows = ["s2", "s3", "solo"].map((id) => ({
      anime_id: id,
      series_id: id === "solo" ? null : "show",
      explanation: "why",
      explanation_details: {},
    }));
  });

  it("collapses repeat seasons from older runs before applying the limit", async () => {
    const personal = await queries.getUserRecommendations("viewer", { limit: 2 });
    const shared = await queries.getCollaborativeRecommendations(
      "viewer",
      "friend",
      DEFAULT_COLLABORATIVE_RECOMMENDATION_PREFS.mode,
    );
    assert.deepEqual(personal.map((row) => row.anime_id), ["s2", "solo"]);
    assert.deepEqual(shared.map((row) => row.anime_id), ["s2", "solo"]);
  });

  it("does not surface a sibling season after a dismissal", async () => {
    dismissed = ["s2"];
    const rows = await queries.getUserRecommendations("viewer");
    assert.deepEqual(rows.map((row) => row.anime_id), ["solo"]);
  });
});
