import { z } from "zod";
import { ageOn, requiredBirthDateSchema } from "./profile";
import { studentClassSchema, type EnrollmentDraft } from "./students";

export const participationInputSchema = z.object({
  birthDate: requiredBirthDateSchema,
  enrollment: studentClassSchema,
});

export function isParticipationComplete(birthDate: string, enrollment: EnrollmentDraft, onDate?: string) {
  if (!participationInputSchema.safeParse({ birthDate, enrollment }).success) return false;
  return !(enrollment.isStudent && (ageOn(birthDate, onDate) ?? 0) < 18 && enrollment.classTime.startsWith("18:"));
}
