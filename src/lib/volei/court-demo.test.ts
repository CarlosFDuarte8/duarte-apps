import { expect, it } from "vitest";
import { createCourtDemo } from "./court-demo";
import { applyCourtAction, courtStateSchema } from "./court";

it("creates independent fictitious rosters with two teams ready and spare arrivals", () => {
  for (const count of [3, 4] as const) {
    const { roster, state } = createCourtDemo(count);
    expect(roster).toHaveLength(count * 6);
    expect(roster.every((person) => person.key.startsWith("demo:"))).toBe(true);
    expect(new Set(roster.map((person) => person.id)).size).toBe(count * 6);
    expect(state.arrivals).toHaveLength(12);
    expect(state.teams.map((team) => team.length)).toEqual(
      count === 3 ? [6, 6, 0] : [6, 6, 0, 0],
    );
    expect(courtStateSchema.safeParse(state).success).toBe(true);
    const snapshot = structuredClone(state);
    const next = applyCourtAction(state, roster, {
      type: "winner",
      team: 0,
      scores: [25, 23, 0, 0],
    });
    expect(next.history[0].result?.scores).toEqual([
      { team: 0, points: 25 },
      { team: 1, points: 23 },
    ]);
    expect(state).toEqual(snapshot);
    expect(createCourtDemo(count).state.history).toEqual([]);
  }
});
