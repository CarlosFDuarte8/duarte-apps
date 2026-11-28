import { z } from "zod";
import { today } from "./domain";
import { phoneSchema } from "./phone";
export const emergencyContactSchema = z
  .object({
    emergency_name: z.string().trim().max(100),
    emergency_phone: z.union([z.literal(""), phoneSchema]),
    emergency_relationship: z.string().trim().max(60),
  })
  .refine(
    (value) =>
      (!value.emergency_name &&
        !value.emergency_phone &&
        !value.emergency_relationship) ||
      !!(value.emergency_name && value.emergency_phone),
    "Preencha nome e telefone do contato de emergência, ou deixe os campos vazios.",
  );
export const skillLabels = [
  "Sem avaliação",
  "Iniciante",
  "Básico",
  "Intermediário",
  "Avançado",
  "Muito avançado",
] as const;

export function ageOn(birthDate: string | null | undefined, on = today()) {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > on)
    return null;
  const date = new Date(`${birthDate}T12:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== birthDate
  )
    return null;
  const age =
    Number(on.slice(0, 4)) -
    Number(birthDate.slice(0, 4)) -
    Number(on.slice(5) < birthDate.slice(5));
  return age >= 0 ? age : null;
}
export const minimumParticipantAge = 14;
export const minimumAgeMessage =
  "Para participar, é necessário ter 14 anos completos na data do cadastro. Confira sua data de nascimento, especialmente o ano.";

export function hasMinimumParticipantAge(birthDate: string | null | undefined, on = today()) {
  return (ageOn(birthDate, on) ?? -1) >= minimumParticipantAge;
}

/** Latest eligible birth date, using today's Brasília calendar date, not the game date. */
export function latestParticipantBirthDate(on = today()) {
  const [year, month, day] = on.split("-").map(Number);
  const birthYear = year - minimumParticipantAge;
  const lastDay = new Date(Date.UTC(birthYear, month, 0)).getUTCDate();
  return `${birthYear}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

function meetsMinimumAge(value: string) {
  // Invalid dates keep their own validation message.
  const age = ageOn(value);
  return age === null || age >= minimumParticipantAge;
}
export const birthDateSchema = z
  .string()
  .refine(
    (value) => value === "" || (value >= "1900-01-01" && ageOn(value) !== null),
    "Informe uma data de nascimento válida, sem data futura.",
  )
  .refine(meetsMinimumAge, minimumAgeMessage)
  .transform((value) => value || null);
export const requiredBirthDateSchema = z
  .string({ error: "Informe sua data de nascimento." })
  .min(1, "Informe sua data de nascimento.")
  .refine(
    (value) => value >= "1900-01-01" && ageOn(value) !== null,
    "Informe uma data de nascimento válida, sem data futura.",
  )
  .refine(meetsMinimumAge, minimumAgeMessage);
export const duplicateMemberMessage =
  "Já existe um cadastro com este telefone, navegador ou nome e data de nascimento. Confira os dados com o responsável.";
export function ageLabel(birthDate: string | null | undefined) {
  const age = ageOn(birthDate);
  return age === null
    ? "Nascimento não informado"
    : `${age} anos · ${age < 18 ? "Menor de 18" : "18 anos ou mais"}`;
}
export type PersonProfile = {
  birth_date: string | null;
  photo_url: string | null;
};
