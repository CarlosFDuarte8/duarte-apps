"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { releaseAdminGuest } from "@/app/admin/volei-actions";
import { guestStandbyNotice } from "@/lib/volei/guest-policy";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { useRun } from "./use-run";

export function GuestReleasePanel({ eventId, finalized, guests }: {
  eventId: string;
  finalized: boolean;
  guests: { id: string; name: string; responsible: string; status: string }[];
}) {
  const { run, pending, feedback } = useRun({ revalidated: true, successMessage: "Convidado liberado para jogar. Registre a chegada na quadra." });
  if (!guests.length) return null;
  return <VolleyCard as="section">
    <VolleySectionHeader title="Liberação dos convidados" description={guestStandbyNotice} />
    <p>Primeiro registre a saída do membro na quadra. Depois libere o convidado aqui e registre a chegada dele. O horário configurado e a prioridade dos membros continuam valendo.</p>
    <Button asChild variant="outline"><Link href={`/admin/volei/${eventId}/quadra`}>Registrar saída na quadra</Link></Button>
    <div className="sc-table-wrap"><table className="sc-table">
      <thead><tr><th>Convidado</th><th>Responsável</th><th>Situação</th></tr></thead>
      <tbody>{guests.map(guest => <tr key={guest.id}>
        <td data-label="Convidado">{guest.name}</td><td data-label="Responsável">{guest.responsible}</td>
        <td data-label="Situação">{guest.status === "confirmado" ? "Liberado para jogar" : <Button type="button" variant="outline" disabled={pending || finalized} aria-label={`Liberar ${guest.name} para jogar`} onClick={() => run(() => releaseAdminGuest(eventId, guest.id))}>Liberar para jogar</Button>}</td>
      </tr>)}</tbody>
    </table></div>
    {feedback}
  </VolleyCard>;
}
