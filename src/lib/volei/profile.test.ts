import { afterEach, describe, expect, it, vi } from "vitest";
import { ageOn, birthDateSchema, requiredBirthDateSchema, emergencyContactSchema, hasMinimumParticipantAge, latestParticipantBirthDate, minimumAgeMessage } from "./profile";
describe("Idade do participante", () => {
  it("normaliza telefone de emergência e exige nome com telefone", () => {
    expect(
      emergencyContactSchema.parse({
        emergency_name: " Maria ",
        emergency_phone: "(61) 99999-1234",
        emergency_relationship: " mãe ",
      }),
    ).toEqual({
      emergency_name: "Maria",
      emergency_phone: "+5561999991234",
      emergency_relationship: "mãe",
    });
    expect(
      emergencyContactSchema.safeParse({
        emergency_name: "Maria",
        emergency_phone: "",
        emergency_relationship: "",
      }).success,
    ).toBe(false);
    expect(
      emergencyContactSchema.safeParse({
        emergency_name: "",
        emergency_phone: "",
        emergency_relationship: "",
      }).success,
    ).toBe(true);
  });
  it("completa 18 somente no aniversário, sem deslocamento de fuso", () => {
    expect(ageOn("2008-10-28", "2026-10-27")).toBe(17);
    expect(ageOn("2008-10-28", "2026-10-28")).toBe(18);
    expect(ageOn("2008-10-28", "2026-10-29")).toBe(18);
  });
  it("mantém nascimento desconhecido e rejeita datas inválidas ou futuras", () => {
    expect(ageOn(null)).toBeNull();
    expect(ageOn("2008-02-30")).toBeNull();
    expect(ageOn("2099-01-01", "2026-10-28")).toBeNull();
    expect(birthDateSchema.safeParse("").success).toBe(true);
    expect(birthDateSchema.safeParse("2025-02-29").success).toBe(false);
    expect(birthDateSchema.safeParse("2099-01-01").success).toBe(false);
  });
  it("exige nascimento válido nos cadastros e confirmações", () => {
    for (const value of [undefined, null, "", "1899-12-31", "2008-02-30", "2099-01-01", "17/11/2008"]) {
      expect(requiredBirthDateSchema.safeParse(value).success).toBe(false);
    }
    expect(requiredBirthDateSchema.parse("2008-02-29")).toBe("2008-02-29");
  });
});

describe("Idade mínima de 14 anos no cadastro", () => {
  afterEach(() => vi.useRealTimers());

  it("aceita o aniversário de 14 anos e rejeita até a véspera, sem antecipar pelo jogo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-18T15:00:00Z"));
    expect(latestParticipantBirthDate()).toBe("2012-11-18");
    expect(requiredBirthDateSchema.safeParse("2012-11-18").success).toBe(true);
    expect(requiredBirthDateSchema.safeParse("2012-11-19").success).toBe(false);
    expect(requiredBirthDateSchema.safeParse("2026-09-04").error?.issues[0].message).toBe(minimumAgeMessage);
    expect(birthDateSchema.safeParse("2026-09-04").success).toBe(false);
    expect(birthDateSchema.parse("")).toBeNull();
  });

  it("espera meia-noite em Brasília, mesmo que a data UTC já tenha virado", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-18T02:59:59Z"));
    expect(hasMinimumParticipantAge("2012-11-18")).toBe(false);
    vi.setSystemTime(new Date("2026-11-18T03:00:00Z"));
    expect(hasMinimumParticipantAge("2012-11-18")).toBe(true);
  });

  it("trata 29 de fevereiro sem criar um limite inválido no calendário", () => {
    expect(latestParticipantBirthDate("2028-02-29")).toBe("2014-02-28");
    expect(hasMinimumParticipantAge("2012-02-29", "2026-02-28")).toBe(false);
    expect(hasMinimumParticipantAge("2012-02-29", "2026-03-01")).toBe(true);
  });
});
