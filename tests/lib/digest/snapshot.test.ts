import assert from "node:assert/strict";
import { before, beforeEach, describe, it, mock } from "node:test";

type Row = Record<string, unknown>;

const state: {
  upserts: { payload: Row; options: Row }[];
  storedRow: Row | null;
} = { upserts: [], storedRow: null };

/**
 * Supabase stand-in for one server render. Every GET of weekly_digests
 * answers with the response of the first read ("no row"), the way Next's
 * request memoization replays an identical fetch within a render.
 */
function fakeClient() {
  return {
    from(table: string) {
      if (table === "user_events") {
        const events = {
          select: () => events,
          eq: () => events,
          gte: () => events,
          lt: () => events,
          order: async () => ({ data: [], error: null }),
        };
        return events;
      }
      const read = {
        select: () => read,
        eq: () => read,
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return {
        select: read.select,
        upsert(payload: Row, options: Row) {
          state.upserts.push({ payload, options });
          state.storedRow = {
            id: "digest-1",
            generated_at: "2026-12-07T00:00:00.000Z",
            viewed_at: null,
            dismissed_at: null,
            ...payload,
          };
          const written = {
            select: () => written,
            single: async () => ({ data: state.storedRow, error: null }),
            then: (resolve: (value: unknown) => unknown) =>
              Promise.resolve({ data: null, error: null }).then(resolve),
          };
          return written;
        },
      };
    },
  };
}

let getOrCreateLatestDigest: typeof import("@/lib/digest/snapshot").getOrCreateLatestDigest;

before(async () => {
  mock.module("@/lib/supabase/server", {
    namedExports: { createClient: async () => fakeClient() },
  });
  ({ getOrCreateLatestDigest } = await import("@/lib/digest/snapshot"));
});

describe("getOrCreateLatestDigest", () => {
  beforeEach(() => {
    state.upserts = [];
    state.storedRow = null;
  });

  it("returns the snapshot it writes without re-reading it in the same render", async () => {
    const digest = await getOrCreateLatestDigest(
      "user-1",
      "America/Chicago",
      new Date("2026-12-07T18:00:00Z"),
    );

    assert.ok(digest, "expected a digest snapshot");
    assert.equal(digest.user_id, "user-1");
    assert.equal(digest.week_start, "2026-11-30");
    assert.equal(digest.summary.version, 1);
    assert.equal(state.upserts.length, 1);
  });

  it("skips weeks before digests launched", async () => {
    const digest = await getOrCreateLatestDigest(
      "user-1",
      "UTC",
      new Date("2026-07-01T12:00:00Z"),
    );
    assert.equal(digest, null);
    assert.equal(state.upserts.length, 0);
  });
});
