import { expect, it } from "vitest";
import { emptyCourt } from "./court";
import {
  currentScoreDraft,
  draftCourtScores,
  editCourtScore,
} from "./court-score-draft";

it("preserves local points across clock, arrival and substitution updates without mutating saved scores", () => {
  const state = { ...emptyCourt(), started: true };
  let draft = editCourtScore(state, null, 0, "25");
  draft = editCourtScore(state, draft, 1, "23");
  expect(draftCourtScores(draft!)).toEqual([25, 23, 0, 0]);
  expect(state.live).toBeUndefined();
  const updated = {
    ...state,
    teams: [["a"], ["b"], []],
    live: { scores: [0, 0, 0, 0], elapsedMs: 5000, startedAt: null },
  };
  expect(currentScoreDraft(updated, draft)).toBe(draft);
  expect(editCourtScore(updated, draft, 2, "99")).toBe(draft);
  for (const invalid of ["-1", "1000", "1.5", "1e2", "NaN"])
    expect(editCourtScore(updated, draft, 0, invalid)).toBe(draft);
  expect(draftCourtScores(editCourtScore(updated, draft, 1, "")!)).toEqual([
    25, 0, 0, 0,
  ]);
});
it("discards the draft after rotation, a new draw or a remotely changed score", () => {
  const state = { ...emptyCourt(), started: true, matchId: "first" };
  const draft = editCourtScore(state, null, 0, "25");
  expect(currentScoreDraft({ ...state, round: 1 }, draft)).toBeNull();
  expect(currentScoreDraft({ ...state, matchId: "redrawn" }, draft)).toBeNull();
  expect(currentScoreDraft({ ...state, playing: [0, 2] }, draft)).toBeNull();
  expect(
    currentScoreDraft(
      {
        ...state,
        live: { scores: [1, 0, 0, 0], elapsedMs: 0, startedAt: null },
      },
      draft,
    ),
  ).toBeNull();
});
