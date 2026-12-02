import { VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { Printer } from "lucide-react";
import { notFound } from "next/navigation";
import { requireVoleiPermission } from "@/lib/volei/access";
import { canAccess } from "@/lib/volei/permissions";
import { managementEvent, managementMembers } from "@/lib/volei/management-data";

import { EventManager } from "@/components/volei/event-manager";
import { getEvent, listMembers, publicEvent } from "@/lib/volei/repository";
import { GameRoster } from "@/components/volei/game-roster";
import { formatDate,today } from "@/lib/volei/domain";
import { eventResponses } from "@/lib/volei/organization-repository";
import { EventOrganizationPanel } from "@/components/volei/event-organization-panel";
import { Button } from "@/components/ui/button";
import { AdminParticipantForm } from "@/components/volei/admin-participant-form";
import { GuestReleasePanel } from "@/components/volei/guest-release-panel";
import { AdminGuestForm } from "@/components/volei/admin-guest-form";
import { EventAttendancePanel } from "@/components/volei/event-attendance-panel";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { client,access } = await requireVoleiPermission("attendance.manage","presence.manage","court.manage","guests.manage","gate.print");
  const game = await publicEvent(id);
  const [found, members, responses] = await Promise.all([
    access.owner ? getEvent(client, id) : managementEvent(client,id),
    access.owner ? listMembers(client) : managementMembers(client),
    access.owner ? eventResponses(client,id) : Promise.resolve([]),
  ]);
  if (!found) notFound();
  const availableMembers = members.filter(member => member.is_active && !member.blocked && member.membership_status === "approved");
  const sponsors = availableMembers.filter(member => found.attendance.some(row => row.member_id === member.id && ["confirmado","espera"].includes(row.status))).map(({ id,name }) => ({ id,name })).sort((a,b) => a.name.localeCompare(b.name,"pt-BR"));
  return (
    <>
      <VolleyPageHeader
        eyebrow="Vôlei"
        title={formatDate(found.event.date)}
        actions={
          <>
            {canAccess(access,"court.manage") && <Button asChild variant="outline">
              <Link href={`/admin/volei/${id}/quadra`}>
                Montar times e controlar a quadra
              </Link>
            </Button>}
            {canAccess(access,"presence.manage") && <Button asChild variant="outline">
              <Link href={`/admin/volei/frequencia/${id}`}>
                Conferir quem compareceu
              </Link>
            </Button>}
            {canAccess(access,"gate.print") && <Button asChild>
              <Link href={`/admin/volei/${id}/portaria`}>
                <Printer aria-hidden="true" /> Imprimir lista da portaria
              </Link>
            </Button>}
            <Link
              className="sc-button sc-btn-ghost"
              href={`/admin/volei?mes=${found.event.date.slice(0, 7)}`}
            >
              ← Voltar
            </Link>
          </>
        }
      />
      {access.owner && <Button asChild variant="outline"><Link href={`/admin/volei/avisos?jogo=${id}#conferencia`}>Avisos e conferência de responsáveis deste jogo</Link></Button>}
      {access.owner && <Button asChild variant="outline"><Link href={`/admin/volei/historico?jogo=${id}`}>Histórico de ações deste encontro</Link></Button>}
      {access.owner && <EventOrganizationPanel eventId={id} requested={!!found.event.reconfirm_requested_at} today={found.event.date===today()} finished={!!found.event.presence_closed_at} people={members.filter(member=>found.attendance.some(row=>row.member_id===member.id && row.status==="confirmado")).map(({id,name})=>({id,name}))} responses={responses} />}
      {canAccess(access,"attendance.manage") && <AdminParticipantForm
        key={`${id}:${found.event.allow_guests !== false}`}
        eventId={id}
        members={availableMembers.map(({ id, name, phone }) => ({ id, name, phone }))}
        finalized={!!found.event.presence_closed_at}
        sponsors={sponsors}
        allowNewMembers={access.owner}
        allowGuests={canAccess(access,"guests.manage") && found.event.allow_guests !== false}
      />}
      {!canAccess(access,"attendance.manage") && canAccess(access,"guests.manage") && <AdminGuestForm eventId={id} finalized={!!found.event.presence_closed_at} sponsors={sponsors} allowed={found.event.allow_guests !== false} />}
      {canAccess(access,"guests.manage") && <GuestReleasePanel eventId={id} finalized={!!found.event.presence_closed_at} allowed={found.event.allow_guests !== false} canManageCourt={canAccess(access,"court.manage")} guests={found.guests.filter(guest => ["confirmado", "espera"].includes(guest.status)).map(guest => ({ id: guest.id, memberId: guest.member_id, name: guest.name, status: guest.status, responsible: members.find(member => member.id === guest.member_id)?.name ?? "Responsável" }))} />}
      {access.owner ? <EventManager
        event={found.event}
        members={members}
        attendance={found.attendance}
        guests={found.guests}
      /> : canAccess(access,"attendance.manage") && <EventAttendancePanel eventId={id} members={members} attendance={found.attendance} finalized={!!found.event.presence_closed_at} />}
      {game && <GameRoster game={game} updatedAt={new Date().toISOString()} />}
    </>
  );
}
