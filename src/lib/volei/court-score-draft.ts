import type { CourtState } from "./court";

export type CourtScoreDraft = {
  match: string;
  base: string;
  values: string[];
};

function matchKey(state: CourtState) {
  return JSON.stringify([
    state.matchId,
    state.round,
    state.playing,
    state.started,
  ]);
}
function savedScores(state: CourtState) {
  return state.live?.scores ?? [0, 0, 0, 0];
}
/** Clock, arrival and substitution updates preserve the current match's draft. */
export function currentScoreDraft(
  state: CourtState,
  draft: CourtScoreDraft | null,
) {
  return draft?.match === matchKey(state) &&
    draft.base === JSON.stringify(savedScores(state))
    ? draft
    : null;
}
export function editCourtScore(
  state: CourtState,
  draft: CourtScoreDraft | null,
  team: number,
  value: string,
): CourtScoreDraft | null {
  if (
    !state.started ||
    !state.playing.includes(team) ||
    !/^\d{0,3}$/.test(value)
  )
    return draft;
  const current = currentScoreDraft(state, draft);
  const values = [...(current?.values ?? savedScores(state).map(String))];
  values[team] = value;
  return {
    match: matchKey(state),
    base: JSON.stringify(savedScores(state)),
    values,
  };
}
export function draftCourtScores(draft: CourtScoreDraft) {
  return draft.values.map((value) => Number(value || "0"));
}
