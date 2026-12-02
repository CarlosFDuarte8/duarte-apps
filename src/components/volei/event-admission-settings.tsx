"use client";

import { Checkbox } from "@/components/ui/checkbox";

function PolicySetting({
  name,
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  name: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="volley-form">
      <label className="vl-check">
        <Checkbox
          name={name}
          checked={checked}
          onCheckedChange={(value) => onChange(value === true)}
          disabled={disabled}
        />
        <span>{label}</span>
      </label>
      <p className="volley-muted">{description}</p>
    </div>
  );
}

export function EventAdmissionSettings({
  allowMinors,
  onMinorsChange,
  allowGuests,
  onGuestsChange,
  disabled,
}: {
  allowMinors: boolean;
  onMinorsChange: (allowed: boolean) => void;
  allowGuests: boolean;
  onGuestsChange: (allowed: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <>
      <PolicySetting
        name="allow_minors"
        label="Autorizar confirmações de menores de 18 anos"
        checked={allowMinors}
        onChange={onMinorsChange}
        disabled={disabled}
        description="Na área pública, menores autorizados confirmam das 8h às 18h do dia do jogo. A idade mínima continua sendo 14 anos completos. Para esta opção, a maioridade é considerada no dia do encontro."
      />
      <PolicySetting
        name="allow_guests"
        label="Autorizar convidados neste encontro"
        checked={allowGuests}
        onChange={onGuestsChange}
        disabled={disabled}
        description="Ao desativar, novos convites e liberações ficam bloqueados. Convidados já inscritos são preservados e podem ser cancelados pela organização. Quem já foi liberado mantém sua situação até o cancelamento."
      />
    </>
  );
}
