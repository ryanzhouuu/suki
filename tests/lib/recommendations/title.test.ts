import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { recommendationTitle, startingEntryLabel } from "@/lib/recommendations/title";
import type { RecommendationRow } from "@/lib/recommendations/types";

function row(seriesTitle?: string, anime: object = {}): RecommendationRow {
  return {
    anime: { english_title: "Attack on Titan", romaji_title: "Shingeki", season_year: 2013, ...anime },
    parsedExplanationDetails: { seriesTitle },
  } as unknown as RecommendationRow;
}

describe("recommendation titles", () => {
  it("uses the series name and names the entry to start with", () => {
    const pick = row("Titan Saga");
    assert.equal(recommendationTitle(pick), "Titan Saga");
    assert.equal(startingEntryLabel(pick), "Start with Attack on Titan (2013)");
  });

  it("omits an unknown year", () => {
    assert.equal(
      startingEntryLabel(row("Titan Saga", { season_year: null })),
      "Start with Attack on Titan",
    );
  });

  it("uses the entry's own title when it does not stand for a series", () => {
    assert.equal(recommendationTitle(row()), "Attack on Titan");
    assert.equal(recommendationTitle(row(undefined, { english_title: null })), "Shingeki");
    assert.equal(startingEntryLabel(row()), null);
  });
});
