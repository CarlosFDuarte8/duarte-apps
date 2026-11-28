"use client";
import { useEffect, useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { saveSkillLevel } from "@/app/admin/volei-profile-actions";
import { skillLabels } from "@/lib/volei/profile";
import { useRun } from "./use-run";
export function SkillLevelForm({
  id,
  guest = false,
  level,
  embedded = false,
  onSaved,
  onPendingChange,
  onDraftChange,
  submitLabel = "Salvar nível",
  requireLevel = false,
  autoFocus = false,
}: {
  id: string;
  guest?: boolean;
  level?: number | null;
  embedded?: boolean;
  onSaved?: (level: number | null) => void;
  onPendingChange?: (pending: boolean) => void;
  onDraftChange?: (level: number | null) => void;
  submitLabel?: string;
  requireLevel?: boolean;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState(String(level ?? 0));
  const [saved, setSaved] = useState(false);
  const { run, pending, feedback } = useRun({ revalidated: true });
  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);
  return (
    <form
      className={embedded ? "volley-form" : "vl-box"}
      onSubmit={(e) => {
        e.preventDefault();
        if (requireLevel && !Number(value)) return;
        setSaved(false);
        run(
          () => saveSkillLevel(id, guest, Number(value) || null),
          () => {
            setSaved(true);
            onSaved?.(Number(value) || null);
          },
        );
      }}
    >
      {!embedded && (
        <h2 className="vm-editor-heading">Nível para equilibrar os times</h2>
      )}
      <p className="vm-hint">
        Avaliação privada, ajustada pelo responsável conforme conhece a pessoa.
        Sem avaliação usa peso intermediário no sorteio.
      </p>
      <label>
        Nível
        <NativeSelect
          value={value}
          disabled={pending}
          autoFocus={autoFocus}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
            onDraftChange?.(Number(e.target.value) || null);
          }}
        >
          {skillLabels.map((label, index) => (
            <option
              key={label}
              value={index}
              disabled={requireLevel && index === 0}
            >
              {index
                ? `${index} · ${label}`
                : requireLevel
                  ? "Selecione o nível"
                  : label}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Button
        variant="outline"
        loading={pending}
        disabled={requireLevel && !Number(value)}
      >
        {submitLabel}
      </Button>
      {saved && (
        <p role="status" className="vm-success">
          Nível atualizado.
        </p>
      )}
      {feedback}
    </form>
  );
}
