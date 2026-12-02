import { applyCourtAction, emptyCourt, type CourtRosterPerson } from "./court";

/** Fictitious identities deliberately cannot pass the server action's UUID guard. */
export function createCourtDemo(
  teams: 3 | 4 = 3,
  now = new Date().toISOString(),
) {
  const roster: CourtRosterPerson[] = Array.from(
    { length: teams * 6 },
    (_, index) => ({
      key: `demo:${index + 1}`,
      id: `demo-${index + 1}`,
      memberId: `demo-${index + 1}`,
      name: `Jogador de teste ${String(index + 1).padStart(2, "0")}`,
      guest: index >= teams * 6 - 2,
      skill: (index % 5) + 1,
      checkedInAt: null,
    }),
  );
  let state = emptyCourt(teams);
  for (const person of roster.slice(0, 12)) {
    state = applyCourtAction(
      state,
      roster,
      { type: "arrive", key: person.key },
      Math.random,
      now,
    );
  }
  state = applyCourtAction(
    state,
    roster,
    { type: "shuffle" },
    Math.random,
    now,
  );
  return { roster, state };
}
