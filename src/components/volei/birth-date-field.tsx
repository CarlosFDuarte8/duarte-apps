"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { today } from "@/lib/volei/domain";
import { ageOn, latestParticipantBirthDate, minimumAgeMessage, minimumParticipantAge } from "@/lib/volei/profile";
import { RequiredMark } from "./required-mark";

export function BirthDateField({
  value,
  onChange,
  disabled = false,
  required = true,
  maxDate = today(),
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  maxDate?: string;
}) {
  const id = useId();
  const latest = latestParticipantBirthDate();
  const age = ageOn(value);
  const tooYoung = age !== null && age < minimumParticipantAge;
  return (
    <div className="vp-birth-label">
      <label htmlFor={id}>
        <span>Data de nascimento{required ? <RequiredMark /> : " (opcional)"}</span>
        <Input
          id={id}
          name="birth_date"
          aria-label={required ? "Data de nascimento" : "Data de nascimento (opcional)"}
          type="date"
          autoComplete="bday"
          min="1900-01-01"
          max={maxDate < latest ? maxDate : latest}
          value={value}
          required={required}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={tooYoung || undefined}
          aria-describedby={`${id}-rule ${id}-privacy${tooYoung ? ` ${id}-error` : ""}`}
        />
      </label>
      <small id={`${id}-rule`}>Idade mínima: 14 anos completos na data do cadastro.</small>
      {tooYoung && <p id={`${id}-error`} role="alert" className="volley-error">{minimumAgeMessage}</p>}
      <small id={`${id}-privacy`}>
        Informação privada para os administradores. Não aparece na lista pública.
      </small>
    </div>
  );
}
