import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyCourt, type CourtState } from "./court";
vi.mock("server-only", () => ({}));
vi.mock("./repository", () => ({
  getEvent: vi.fn(),
  listMembers: vi.fn(),
  listGuestProfiles: vi.fn(),
}));
vi.mock("./management-data", () => ({
  managementEvent: vi.fn(),
  managementMembers: vi.fn(),
}));
import { getEvent, listMembers, listGuestProfiles } from "./repository";
import { courtData, mutateCourtArrivals } from "./court-repository";
import type { VoleiMember } from "./domain";

beforeEach(() => vi.clearAllMocks());
function fixture() {
  const members = Array.from({ length: 4 }, (_, index) => ({
    id: String(index),
    name: `Pessoa ${index}`,
    is_active: true,
    blocked: false,
    membership_status: "approved",
    skill_level: 3,
  })) as VoleiMember[];
  const found = {
    event: { id: "event", max_teams: 3 },
    attendance: members.map((person, index) => ({
      member_id: person.id,
      status: index === 3 ? "espera" : "confirmado",
      checked_in_at: null as string | null,
    })),
    guests: [],
  };
  vi.mocked(getEvent).mockResolvedValue(
    found as unknown as NonNullable<Awaited<ReturnType<typeof getEvent>>>,
  );
  vi.mocked(listMembers).mockResolvedValue(
    members.map((person) => ({ ...person, photo_url: null })),
  );
  vi.mocked(listGuestProfiles).mockResolvedValue([]);
  let session = { version: 0, state: emptyCourt() };
  let fail = "m:1";
  const writes: { p_version: number; p_state: CourtState }[] = [];
  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: session, error: null }),
        }),
      }),
    }),
    rpc: vi.fn(
      async (_: string, input: { p_version: number; p_state: CourtState }) => {
        writes.push(structuredClone(input));
        if (input.p_version !== session.version)
          return { error: { code: "P0001", message: "Conflito de versão" } };
        if (
          fail &&
          input.p_state.arrivals.some((person) => person.key === fail)
        ) {
          fail = "";
          return { error: { code: "P0001", message: "Liberação pendente" } };
        }
        session = { version: session.version + 1, state: input.p_state };
        for (const arrival of session.state.arrivals) {
          const row = found.attendance.find(
            (row) => `m:${row.member_id}` === arrival.key,
          );
          if (row) row.checked_in_at = arrival.arrivedAt;
        }
        return { data: session.version, error: null };
      },
    ),
  };
  return {
    client: client as unknown as SupabaseClient,
    writes,
    session: () => session,
  };
}

it("keeps waiting registrations outside the eligible court roster", async () => {
  const f = fixture();
  const data = await courtData(f.client, "event");
  expect(data?.roster.map((person) => person.key)).toEqual([
    "m:0",
    "m:1",
    "m:2",
  ]);
  expect(data?.waitingRoster.map((person) => person.key)).toEqual(["m:3"]);
});
it("persists batch successes, retains a failed arrival and retries without duplicating completed writes", async () => {
  const f = fixture();
  const first = await mutateCourtArrivals(
    f.client,
    "event",
    ["m:0", "m:1", "m:2", "m:0"],
    0,
  );
  expect(first.completed).toEqual(["m:0", "m:2"]);
  expect(first.failed).toEqual([
    { key: "m:1", name: "Pessoa 1", error: "Liberação pendente" },
  ]);
  expect(f.writes.map((write) => write.p_version)).toEqual([0, 1, 1]);
  expect(first.version).toBe(2);
  const retry = await mutateCourtArrivals(
    f.client,
    "event",
    ["m:0", "m:1", "m:2"],
    2,
  );
  expect(retry.error).toBe("");
  expect(retry.completed).toHaveLength(3);
  expect(f.writes).toHaveLength(4);
  expect(
    new Set(f.session().state.arrivals.map((person) => person.key)).size,
  ).toBe(3);
});
it("refuses unconfirmed participants and stale versions without a database mutation", async () => {
  const f = fixture();
  const waiting = await mutateCourtArrivals(f.client, "event", ["m:3"], 0);
  expect(waiting.completed).toEqual([]);
  expect(waiting.failed[0].error).toContain("confirmada");
  const conflict = await mutateCourtArrivals(f.client, "event", ["m:0"], 4);
  expect(conflict.error).toContain("atualizada");
  expect(f.writes).toEqual([]);
});
