import { VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { Printer } from "lucide-react";
import { notFound } from "next/navigation";
import { requireVoleiAdmin as requireAdmin } from "@/lib/volei/auth";

import { EventManager } from "@/components/volei/event-manager";
import { getEvent, listMembers, publicEvent } from "@/lib/volei/repository";
import { GameRoster } from "@/components/volei/game-roster";
import { formatDate } from "@/lib/volei/domain";
import { Button } from "@/components/ui/button";
import { AdminParticipantForm } from "@/components/volei/admin-participant-form";
import { GuestReleasePanel } from "@/components/volei/guest-release-panel";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { client } = await requireAdmin();
  const game = await publicEvent(id);
  const [found, members] = await Promise.all([
    getEvent(client, id),
    listMembers(client),
  ]);
  if (!found) notFound();
  return (
    <>
      <VolleyPageHeader
        eyebrow="Vôlei"
        title={formatDate(found.event.date)}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/admin/volei/${id}/quadra`}>
                Montar times e controlar a quadra
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/admin/volei/frequencia/${id}`}>
                Conferir quem compareceu
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/admin/volei/${id}/portaria`}>
                <Printer aria-hidden="true" /> Imprimir lista da portaria
              </Link>
            </Button>
            <Link
              className="sc-button sc-btn-ghost"
              href={`/admin/volei?mes=${found.event.date.slice(0, 7)}`}
            >
              ← Voltar
            </Link>
          </>
        }
      />
      <AdminParticipantForm
        eventId={id}
        members={members.filter(member => member.is_active && !member.blocked && member.membership_status === "approved").map(({ id, name, phone }) => ({ id, name, phone }))}
        finalized={!!found.event.presence_closed_at}
        sponsors={members
          .filter(
            (member) =>
              member.is_active &&
              !member.blocked &&
              member.membership_status === "approved" &&
              found.attendance.some(
                (row) =>
                  row.member_id === member.id &&
                  ["confirmado", "espera"].includes(row.status),
              ),
          )
          .map(({ id, name }) => ({ id, name }))
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))}
      />
      <GuestReleasePanel eventId={id} finalized={!!found.event.presence_closed_at} guests={found.guests.filter(guest => ["confirmado", "espera"].includes(guest.status)).map(guest => ({ id: guest.id, name: guest.name, status: guest.status, responsible: members.find(member => member.id === guest.member_id)?.name ?? "Responsável" }))} />
      <EventManager
        event={found.event}
        members={members}
        attendance={found.attendance}
        guests={found.guests}
      />
      {game && <GameRoster game={game} updatedAt={new Date().toISOString()} />}
    </>
  );
}
