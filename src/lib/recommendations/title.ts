/** Display names for picks that may stand for a whole series. */

import type { RecommendationRow } from "./types";

function entryTitle(row: RecommendationRow): string {
  return row.anime.english_title || row.anime.romaji_title || "Unknown";
}

/** The series name when the pick stands for a series, else the entry's title. */
export function recommendationTitle(row: RecommendationRow): string {
  return row.parsedExplanationDetails?.seriesTitle ?? entryTitle(row);
}

/** Names the entry a series pick acts on; null for single-entry picks. */
export function startingEntryLabel(row: RecommendationRow): string | null {
  if (!row.parsedExplanationDetails?.seriesTitle) return null;
  const year = row.anime.season_year;
  return `Start with ${entryTitle(row)}${year ? ` (${year})` : ""}`;
}
