/** Loads series membership and collapses vector candidates to one per series. */

import { createAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/types/database";

import type { RecommendationRequestPrefs } from "./request-prefs";
import { planSeriesPicks, type SeriesMember } from "./series-picks";
import type { CandidateAnime } from "./types";

/** Keeps each membership read well under Supabase's 1000-row response cap. */
const SERIES_BATCH_SIZE = 50;

type SeriesMembership = {
  members: Map<string, SeriesMember[]>;
  titles: Map<string, string>;
};

async function loadSeriesMembership(seriesIds: string[]): Promise<SeriesMembership> {
  const admin = createAdminClient();
  const batches: string[][] = [];
  for (let i = 0; i < seriesIds.length; i += SERIES_BATCH_SIZE) {
    batches.push(seriesIds.slice(i, i + SERIES_BATCH_SIZE));
  }

  const results = await Promise.all(
    batches.map((ids) =>
      admin
        .from("anime_series_map")
        .select(
          "series_id, series(canonical_title), anime(id, anilist_id, format, season_year, status, genres, episodes)",
        )
        .in("series_id", ids),
    ),
  );

  const members = new Map<string, SeriesMember[]>();
  const titles = new Map<string, string>();
  for (const { data, error } of results) {
    if (error) throw new Error(error.message);
    for (const row of data ?? []) {
      const anime = row.anime as SeriesMember | null;
      const series = row.series as Pick<Tables<"series">, "canonical_title"> | null;
      if (anime) {
        members.set(row.series_id, [...(members.get(row.series_id) ?? []), anime]);
      }
      if (series) titles.set(row.series_id, series.canonical_title);
    }
  }
  return { members, titles };
}

/**
 * One candidate per series, so scoring and sampling choose between shows
 * rather than seasons. The returned entry may not have been a candidate
 * itself: a strong match on season three yields season one.
 */
export async function collapseCandidatesToSeries(
  candidates: CandidateAnime[],
  prefs: RecommendationRequestPrefs,
): Promise<CandidateAnime[]> {
  const seriesIds = [
    ...new Set(candidates.flatMap((entry) => (entry.seriesId ? [entry.seriesId] : []))),
  ];
  const { members, titles } = seriesIds.length
    ? await loadSeriesMembership(seriesIds)
    : { members: new Map(), titles: new Map() };

  const picks = planSeriesPicks(candidates, members, prefs);

  const animeById = new Map<string, Tables<"anime">>(
    candidates.map((entry) => [entry.id, entry]),
  );
  const missingIds = picks
    .map((pick) => pick.animeId)
    .filter((id) => !animeById.has(id));

  if (missingIds.length > 0) {
    const { data, error } = await createAdminClient()
      .from("anime")
      .select("*")
      .in("id", missingIds);
    if (error) throw new Error(error.message);
    for (const anime of data ?? []) animeById.set(anime.id, anime);
  }

  return picks.flatMap((pick) => {
    const anime = animeById.get(pick.animeId);
    if (!anime) return [];
    return [
      {
        ...anime,
        seriesId: pick.seriesId,
        seriesTitle:
          pick.representsSeries && pick.seriesId
            ? (titles.get(pick.seriesId) ?? null)
            : null,
        similarityScore: pick.similarityScore,
      },
    ];
  });
}
