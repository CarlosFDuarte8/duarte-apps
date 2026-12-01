"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  saveEventTemplate,
  deleteEventTemplate,
} from "@/app/admin/volei-organization-actions";
import {
  parseTemplateSettings,
  type EventTemplate,
  type EventTemplateSettings,
} from "@/lib/volei/organization";
import { VolleyConfirmation } from "./modal";
import { useRun } from "./use-run";
import styles from "./organization.module.css";

export function EventTemplateControls({
  templates,
  settings,
  onApply,
  disabled,
}: {
  templates: EventTemplate[];
  settings: EventTemplateSettings;
  onApply: (settings: EventTemplateSettings) => void;
  disabled: boolean;
}) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [confirm, setConfirm] = useState(false);
  const { run, pending, feedback } = useRun({ revalidated: true });
  const template = templates.find((item) => item.id === selected);
  const busy = pending || disabled;
  return (
    <fieldset className="volley-form" disabled={busy}>
      <legend>Modelos de encontro</legend>
      <p className="volley-muted">
        Reutilize regras, local, horários e seleção inicial de membros. As datas
        são escolhidas separadamente.
      </p>
      <div className="sc-fields">
        <label>
          Modelo salvo
          <NativeSelect
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Escolha um modelo</option>
            {templates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            disabled={busy || !template}
            onClick={() => template && onApply(template.settings)}
          >
            Aplicar modelo
          </Button>
          <VolleyConfirmation
            open={confirm}
            onOpenChange={setConfirm}
            title="Excluir este modelo?"
            description="Os encontros já criados continuam preservados."
            trigger={
              <Button
                type="button"
                variant="ghost"
                disabled={busy || !template}
              >
                Excluir modelo
              </Button>
            }
            busy={pending}
            confirmLabel="Excluir modelo"
            destructive
            onConfirm={() =>
              template &&
              run(
                () => deleteEventTemplate(template.id),
                () => {
                  setSelected("");
                  setConfirm(false);
                },
              )
            }
          />
        </div>
        <label>
          Nome do novo modelo
          <Input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Terça · adultos · sem convidados"
          />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !name.trim()}
          onClick={() =>
            run(async () => {
              const result = await saveEventTemplate({ name, settings });
              if (
                !result.error &&
                "template" in result &&
                result.template &&
                parseTemplateSettings(result.template.settings)
              )
                setName("");
              return result;
            })
          }
        >
          Salvar configuração como modelo
        </Button>
      </div>
      {feedback}
    </fieldset>
  );
}
