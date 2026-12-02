"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { releaseAdminGuest } from "@/app/admin/volei-actions";
import { guestStandbyNotice } from "@/lib/volei/guest-policy";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { useRun } from "./use-run";
import { useState } from "react";
import { cancelEventGuest } from "@/app/admin/volei-operator-actions";

export function GuestReleasePanel({ eventId, finalized, guests, canManageCourt = true, allowed = true }: {
  eventId: string;
  finalized: boolean;
  guests: { id: string; name: string; memberId?: string; responsible: string; status: string }[];
  canManageCourt?: boolean;
  allowed?: boolean;
}) {
  const { run, pending, feedback } = useRun({ revalidated: true, successMessage: "Convidado liberado para jogar. Registre a chegada na quadra." });
  const [cancelId,setCancelId] = useState("");
  if (!guests.length) return null;
  return <VolleyCard as="section">
    <VolleySectionHeader title="Liberação dos convidados" description={guestStandbyNotice} />
    {!allowed && <p className="game-notice" role="status">Este encontro não autoriza convidados. Novas liberações estão bloqueadas. Inscrições já registradas podem ser canceladas abaixo.</p>}
    <p>{canManageCourt ? "Primeiro registre a saída do membro na quadra. Depois libere o convidado aqui e registre a chegada dele." : "O responsável pela quadra precisa registrar a saída de um membro antes da liberação do convidado."} O horário configurado e a prioridade dos membros continuam valendo.</p>
    {canManageCourt && <Button asChild variant="outline"><Link href={`/admin/volei/${eventId}/quadra`}>Registrar saída na quadra</Link></Button>}
    <div className="sc-table-wrap"><table className="sc-table">
      <thead><tr><th>Convidado</th><th>Responsável</th><th>Situação</th></tr></thead>
      <tbody>{guests.map(guest => <tr key={guest.id}>
        <td data-label="Convidado">{guest.name}</td><td data-label="Responsável">{guest.responsible}</td>
        <td data-label="Situação"><div className="vl-actions">{guest.status === "confirmado" ? "Liberado para jogar" : <Button type="button" variant="outline" disabled={pending || finalized || !allowed} aria-label={`Liberar ${guest.name} para jogar`} onClick={() => run(() => releaseAdminGuest(eventId, guest.id))}>Liberar para jogar</Button>}
          {guest.memberId && !finalized && (cancelId === guest.id ? <><Button variant="destructive" disabled={pending} onClick={() => run(() => cancelEventGuest({ eventId, memberId: guest.memberId, guestId: guest.id }),() => setCancelId(""),"Cancelando convidado…","Convidado cancelado.")}>Confirmar cancelamento</Button><Button variant="ghost" onClick={() => setCancelId("")}>Manter convidado</Button></> : <Button variant="outline" disabled={pending} onClick={() => setCancelId(guest.id)}>Cancelar convidado</Button>)}
        </div></td>
      </tr>)}</tbody>
    </table></div>
    {feedback}
  </VolleyCard>;
}
