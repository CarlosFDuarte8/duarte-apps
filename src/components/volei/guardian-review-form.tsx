"use client";

import { useState } from "react";
import { saveGuardianReview } from "@/app/admin/volei-notice-actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { GuardianReview } from "@/lib/volei/notices";
import { useRun } from "./use-run";

export function GuardianReviewForm({ memberId, initial }: { memberId: string; initial?: GuardianReview }) {
  const [guardian,setGuardian] = useState(initial?.guardian_presented ?? false);
  const [declaration,setDeclaration] = useState(initial?.declaration_received ?? false);
  const { run,pending,feedback } = useRun({ revalidated: true,successMessage: "Conferência registrada." });
  return <form className="volley-form" onSubmit={event => { event.preventDefault(); run(() => saveGuardianReview({ memberId,guardian,declaration })); }}>
    <label className="vl-check"><Checkbox checked={guardian} disabled={pending} onCheckedChange={checked => setGuardian(checked === true)} /><span>Responsável apresentado à organização</span></label>
    <label className="vl-check"><Checkbox checked={declaration} disabled={pending} onCheckedChange={checked => setDeclaration(checked === true)} /><span>Declaração recebida e conferida</span></label>
    {initial?.updated_at && <p className="volley-muted">Última conferência: {new Intl.DateTimeFormat("pt-BR",{ timeZone: "America/Sao_Paulo",dateStyle: "short",timeStyle: "short" }).format(new Date(initial.updated_at))}</p>}
    {feedback}<Button disabled={pending}>Salvar conferência</Button>
  </form>;
}
