/** Pure rules for turning anime-level candidates into one pick per series. */

import type { Tables } from "@/types/database";

import { matchesRequestPrefs } from "./request-filter";
import type { RecommendationRequestPrefs } from "./request-prefs";
import type { CandidateAnime } from "./types";

/** The anime fields needed to decide which entry stands for a series. */
export type SeriesMember = Pick<
  Tables<"anime">,
  "id" | "anilist_id" | "format" | "season_year" | "status" | "genres" | "episodes"
>;

export type SeriesPick = {
  animeId: string;
  seriesId: string | null;
  similarityScore: number;
  /** True when the entry is where a multi-entry series starts. */
  representsSeries: boolean;
};

/**
 * Where a viewer would start. Movies and OVAs share a tier because either can
 * be a franchise's original; specials are nearly always extras.
 */
const STARTING_FORMAT_PRIORITY: Record<string, number> = {
  TV: 0,
  ONA: 1,
  TV_SHORT: 2,
  MOVIE: 3,
  OVA: 3,
  SPECIAL: 4,
  MUSIC: 5,
};

/** The first main entry of a series, preferring anything already released. */
export function pickStartingEntry(members: SeriesMember[]): SeriesMember | null {
  const sortKey = (entry: SeriesMember) => [
    entry.status === "NOT_YET_RELEASED" ? 1 : 0,
    STARTING_FORMAT_PRIORITY[entry.format ?? ""] ?? 99,
    entry.season_year ?? 9999,
    entry.anilist_id,
  ];

  const [first] = [...members].sort((a, b) => {
    const keyA = sortKey(a);
    const keyB = sortKey(b);
    const index = keyA.findIndex((value, i) => value !== keyB[i]);
    return index === -1 ? 0 : keyA[index] - keyB[index];
  });
  return first ?? null;
}

/**
 * Collapse candidates to one pick per series, keeping the series' best
 * similarity. The pick is the starting entry unless only another candidate
 * satisfies the request (e.g. the viewer asked for a movie). Unmapped anime
 * stand alone. Expects candidates sorted by similarity, best first.
 */
export function planSeriesPicks(
  candidates: CandidateAnime[],
  membersBySeries: Map<string, SeriesMember[]>,
  prefs: RecommendationRequestPrefs,
): SeriesPick[] {
  const groups = new Map<string, CandidateAnime[]>();
  for (const candidate of candidates) {
    const key = candidate.seriesId ?? `anime:${candidate.id}`;
    groups.set(key, [...(groups.get(key) ?? []), candidate]);
  }

  return [...groups.values()].map((group) => {
    const [best] = group;
    const members = best.seriesId
      ? (membersBySeries.get(best.seriesId) ?? group)
      : group;
    const start = pickStartingEntry(members) ?? best;
    const chosen = matchesRequestPrefs(start, prefs)
      ? start
      : (group.find((entry) => matchesRequestPrefs(entry, prefs)) ?? start);

    return {
      animeId: chosen.id,
      seriesId: best.seriesId,
      similarityScore: Math.max(...group.map((entry) => entry.similarityScore)),
      representsSeries: members.length > 1 && chosen.id === start.id,
    };
  });
}

/**
 * Saved picks to show: the first per series, minus any series with a dismissed
 * entry. Covers runs saved before picks were collapsed by series.
 */
export function visibleSeriesPicks<
  T extends { anime_id: string; series_id: string | null },
>(rows: T[], dismissedAnimeIds: string[]): T[] {
  const dismissed = new Set(dismissedAnimeIds);
  const hiddenSeries = new Set(
    rows.filter((row) => dismissed.has(row.anime_id)).map((row) => row.series_id),
  );
  const seenSeries = new Set<string>();

  return rows.filter((row) => {
    if (dismissed.has(row.anime_id)) return false;
    if (!row.series_id) return true;
    if (hiddenSeries.has(row.series_id) || seenSeries.has(row.series_id)) {
      return false;
    }
    seenSeries.add(row.series_id);
    return true;
  });
}
