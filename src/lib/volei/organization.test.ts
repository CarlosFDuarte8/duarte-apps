import { expect, it } from "vitest";
import {
  applyCourtAction,
  emptyCourt,
  playingMilliseconds,
  type CourtRosterPerson,
} from "./court";
import { parseTemplateSettings, csvCell } from "./organization";
import { buildMonthlyReport, monthlyReportCsv } from "./monthly-report";
import { checkInDestination } from "./check-in";
it("retorno de check-in permite apenas a rota local exata", () => {
  const target =
    "/admin/volei/11111111-1111-4111-8111-111111111111/check-in/22222222-2222-4222-8222-222222222222";
  expect(checkInDestination(target)).toBe(target);
  for (const bad of [
    "https://evil.test",
    "//evil.test",
    target + "?next=https://evil.test",
    "/admin/volei/acessos",
    target.replace("check-in", "../check-in"),
  ])
    expect(checkInDestination(bad)).toBeNull();
});
it("modelos não copiam datas e respeitam capacidade e tipos", () => {
  const settings = {
    dates: ["2026-11-28"],
    title: "Vôlei",
    location: "COP",
    start_time: "19:00",
    notes: "",
    max_teams: 3,
    allow_minors: false,
    allow_guests: false,
  };
  expect(parseTemplateSettings(settings)).not.toHaveProperty("dates");
  expect(parseTemplateSettings({ ...settings, max_teams: 8 })).toBeNull();
  expect(
    parseTemplateSettings({
      ...settings,
      preconfirmed_member_ids: Array.from(
        { length: 19 },
        (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      ),
    }),
  ).toBeNull();
});
it("conta tempo apenas com o cronômetro correndo e acompanha substituições, pausas e reset", () => {
  const roster = ["a", "b", "c"].map((id) => ({
    key: id,
    id,
    name: id,
    guest: false,
    memberId: id,
    skill: 3,
    checkedInAt: null,
  })) satisfies CourtRosterPerson[];
  let state = emptyCourt(3);
  for (const person of roster)
    state = applyCourtAction(state, roster, {
      type: "arrive",
      key: person.key,
    });
  state = {
    ...state,
    started: true,
    teams: [["a"], ["b"], ["c"]],
    playing: [0, 1],
    waiting: [2],
  };
  const at = (seconds: number) =>
    new Date(Date.UTC(2026, 10, 28, 22, 0, seconds)).toISOString();
  state = applyCourtAction(
    state,
    roster,
    { type: "clock", command: "start" },
    Math.random,
    at(0),
  );
  state = applyCourtAction(
    state,
    roster,
    { type: "swap", first: "a", second: "c" },
    Math.random,
    at(10),
  );
  state = applyCourtAction(
    state,
    roster,
    { type: "clock", command: "pause" },
    Math.random,
    at(30),
  );
  expect(playingMilliseconds(state, Date.parse(at(60)))).toEqual({
    a: 10000,
    b: 30000,
    c: 20000,
  });
  state = applyCourtAction(
    state,
    roster,
    { type: "clock", command: "reset" },
    Math.random,
    at(60),
  );
  state = applyCourtAction(
    state,
    roster,
    { type: "clock", command: "start" },
    Math.random,
    at(70),
  );
  expect(playingMilliseconds(state, Date.parse(at(80)))).toEqual({
    a: 10000,
    b: 40000,
    c: 30000,
  });
  expect(playingMilliseconds(emptyCourt(3))).toEqual({});
});
it("relatório ignora chamadas pendentes e exporta somente dados de frequência", () => {
  const event = {
    id: "e",
    date: "2026-11-28",
    title: "Jogo",
    presence_closed_at: "2026-11-29",
    attendance: [
      {
        member_id: "m",
        status: "confirmado" as const,
        checked_in_at: "2026-11-28",
      },
    ],
    guests: [{ status: "confirmado" as const, checked_in_at: "2026-11-28" }],
  };
  const report = buildMonthlyReport(
    "2026-11",
    [
      event,
      { ...event, id: "p", date: "2026-11-29", presence_closed_at: null },
    ],
    [{ id: "m", name: "=CMD()" }],
  );
  expect(report).toMatchObject({
    completed: 1,
    pending: 1,
    members: 1,
    guests: 1,
  });
  expect(report.people[0].presences).toBe(1);
  expect(monthlyReportCsv(report)).toContain("'=CMD()");
  expect(monthlyReportCsv(report)).not.toContain("member_id");
  expect(csvCell('a"b')).toBe('"a""b"');
  expect(csvCell("\t+FORMULA")).toBe('"\'\t+FORMULA"');
});
