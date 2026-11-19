"use client";
import { ageOn, requiredBirthDateSchema } from "@/lib/volei/profile";
import type { EnrollmentDraft } from "@/lib/volei/students";
import { BirthDateField } from "./birth-date-field";
import { StudentFields } from "./student-fields";
import { BirthRegistrationNotices } from "./registration-notices";

/** Shared by new registrations and the one-time review before joining. */
export function ParticipationFields({ birthDate, onBirthDateChange, enrollment, onEnrollmentChange, disabled = false, onDate }: {
  birthDate: string;
  onBirthDateChange: (value: string) => void;
  enrollment: EnrollmentDraft;
  onEnrollmentChange: (value: EnrollmentDraft) => void;
  disabled?: boolean;
  onDate?: string;
}) {
  const minor = (ageOn(birthDate, onDate) ?? 0) < 18;
  return <div className="volley-participation-fields">
    <BirthDateField value={birthDate} disabled={disabled} onChange={value => {
      onBirthDateChange(value);
      const age = ageOn(value, onDate);
      if (age !== null && age < 18 && enrollment.classTime.startsWith("18:"))
        onEnrollmentChange({ ...enrollment, classTime: "" });
    }} />
    <StudentFields
      isStudent={enrollment.isStudent} days={enrollment.days} classTime={enrollment.classTime}
      onStudentChange={isStudent => onEnrollmentChange({ ...enrollment, isStudent })}
      onDaysChange={days => onEnrollmentChange({ ...enrollment, days })}
      onClassTimeChange={classTime => onEnrollmentChange({ ...enrollment, classTime })}
      disabled={disabled} requireAnswer selfRegistration
      excludeEveningClass={minor}
    />
    {enrollment.isStudent && !requiredBirthDateSchema.safeParse(birthDate).success && <p className="volley-muted">Preencha sua data de nascimento para conferir os horários disponíveis.</p>}
    <p className="volley-muted">Nascimento e dados da turma são privados. Não aparecem na lista pública.</p>
    <BirthRegistrationNotices birthDate={birthDate} onDate={onDate} />
  </div>;
}
