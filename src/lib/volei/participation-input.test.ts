import { expect, it } from "vitest";
import { isParticipationComplete } from "./participation-input";

it("exige a turma somente para alunos e impede continuar com nascimento inválido", () => {
  expect(isParticipationComplete("1995-01-01",{ isStudent: false,days: [],classTime: "" })).toBe(true);
  expect(isParticipationComplete("1995-01-01",{ isStudent: null,days: [],classTime: "" })).toBe(false);
  expect(isParticipationComplete("1995-01-01",{ isStudent: true,days: [],classTime: "17:00" })).toBe(false);
  expect(isParticipationComplete("1995-01-01",{ isStudent: true,days: [2],classTime: "" })).toBe(false);
  expect(isParticipationComplete("1995-01-01",{ isStudent: true,days: [2],classTime: "17:00" })).toBe(true);
  expect(isParticipationComplete("2026-09-04",{ isStudent: false,days: [],classTime: "" })).toBe(false);
  expect(isParticipationComplete("2010-01-01",{ isStudent: true,days: [2],classTime: "18:00" },"2026-11-18")).toBe(false);
  expect(isParticipationComplete("2008-11-19",{ isStudent: true,days: [2],classTime: "18:00" },"2026-11-19")).toBe(true);
});
