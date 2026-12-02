import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiPermission } from "@/lib/volei/access";
import { canAccess } from "@/lib/volei/permissions";
import { managementEvent, managementMembers } from "@/lib/volei/management-data";
import { getEvent, listMembers } from "@/lib/volei/repository";
import { formatDate, today } from "@/lib/volei/domain";
import {
  PresenceRollCall,
  type PresencePerson,
} from "@/components/volei/presence-roll-call";
import { Button } from "@/components/ui/button";
import "@/components/volei/management.css";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { client,access } = await requireVoleiPermission("presence.manage");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [found, members] = await Promise.all([
    access.owner ? getEvent(client, id) : managementEvent(client,id),
    access.owner ? listMembers(client) : managementMembers(client),
  ]);
  if (!found) notFound();
  const {data:closure,error:closureError} = await client.rpc("volei_closure_summary",{p_event:id});
  if (closureError) throw new Error("Não foi possível conferir a partida antes do encerramento.");
  const names = new Map(members.map((m) => [m.id, m.name]));
  const people: PresencePerson[] = [
    ...found.attendance.map((p) => ({
      id: p.member_id,
      name: names.get(p.member_id) ?? "Membro",
      guest: false,
      status: p.status,
      checkedIn: !!p.checked_in_at,
    })),
    ...found.guests.map((p) => ({
      id: p.member_id,
      name: p.name,
      guest: true,
      status: p.status,
      checkedIn: !!p.checked_in_at,
    })),
  ].sort(
    (a, b) =>
      Number(a.guest) - Number(b.guest) ||
      a.name.localeCompare(b.name, "pt-BR"),
  );
  return (
    <>
      <Button asChild variant="ghost">
        <Link href="/admin/volei/frequencia">← Voltar para frequência</Link>
      </Button>
      {canAccess(access,"court.manage") && <Button asChild variant="outline">
        <Link href={`/admin/volei/${id}/quadra`}>
          Times e controle da quadra
        </Link>
      </Button>}
      <VolleyPageHeader
        eyebrow="CHAMADA DO ENCONTRO"
        title={formatDate(found.event.date)}
        description={<> {found.event.title} ·{" "}
          {[found.event.start_time, found.event.location]
            .filter(Boolean)
            .join(" · ")} </>}
      />
      {found.event.date > today() ? (
        <VolleyCard as="section">
          A chamada fica disponível a partir do dia do jogo.
        </VolleyCard>
      ) : (
        <PresenceRollCall
          canViewCourt={canAccess(access,"court.manage")}
          matchClockRunning={closure?.running === true}
          recordedMatches={typeof closure?.round === "number" ? closure.round : 0}
          eventId={id}
          closed={!!found.event.presence_closed_at}
          people={people}
        />
      )}
    </>
  );
}
