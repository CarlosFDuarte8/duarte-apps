"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { skillLabels } from "@/lib/volei/profile";
import { SkillLevelForm } from "./skill-level-form";
import { VolleyModal } from "./modal";

export function QuickSkillLevel({
  id,
  name,
  level,
  guest = false,
}: {
  id: string;
  name: string;
  level?: number | null;
  guest?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <VolleyModal
      open={open}
      onOpenChange={setOpen}
      busy={busy}
      title={`Nível de ${name}`}
      description="Avaliação privada, disponível apenas na administração. Usada para equilibrar os times."
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Alterar nível de ${name}: ${skillLabels[level ?? 0]}`}
        >
          <Pencil aria-hidden="true" />
          {level ? `${level} · ` : ""}
          {skillLabels[level ?? 0]}
        </Button>
      }
    >
      <SkillLevelForm
        key={`${id}:${level}`}
        id={id}
        guest={guest}
        level={level}
        embedded
        onPendingChange={setBusy}
        onSaved={() => {
          setBusy(false);
          setOpen(false);
        }}
      />
    </VolleyModal>
  );
}
