import { VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiPermission } from "@/lib/volei/access";
import { canAccess } from "@/lib/volei/permissions";
import { courtData } from "@/lib/volei/court-repository";
import { formatDate, today } from "@/lib/volei/domain";

import { Button } from "@/components/ui/button";
import { CourtBoard } from "@/components/volei/court-board";
import { publicNotices } from "@/lib/volei/notice-repository";
import { NoticeFeed } from "@/components/volei/notice-feed";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { client,access } = await requireVoleiPermission("court.manage");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [data,notices] = await Promise.all([courtData(client, id, !access.owner),publicNotices()]);
  if (!data) notFound();
  return (
    <>
      <VolleyPageHeader
        eyebrow="Vôlei · Gestão da quadra"
        title={formatDate(data.event.date)}
        description="Chegadas, times equilibrados, vencedor permanece e fila de rodízio."
        actions={
          <div className="flex flex-wrap gap-2">
            {!data.event.presence_closed_at && (canAccess(access,"attendance.manage") || canAccess(access,"guests.manage")) && (
              <Button asChild>
                <Link href={`/admin/volei/${id}#adicionar-participante`}>
                  Adicionar participante
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/admin/volei/${id}`}>← Voltar ao jogo</Link>
            </Button>
          </div>
        }
      />
      {access.owner && <Button asChild variant="outline"><Link href={`/admin/volei/avisos?jogo=${id}#conferencia`}>Conferir responsáveis e declarações deste jogo</Link></Button>}
      <NoticeFeed context={{ notices: notices.filter(notice => notice.print_at_game),issue: null }} readOnly />
      <CourtBoard
        eventId={id}
        version={data.version}
        state={data.state}
        roster={data.roster}
        maxTeams={data.event.max_teams ?? 3}
        ownerControls={access.owner}
        closed={!!data.event.presence_closed_at || data.event.date > today()}
      />
      {canAccess(access,"presence.manage") && <Button asChild variant="outline">
        <Link href={`/admin/volei/frequencia/${id}`}>
          Conferir e concluir a chamada
        </Link>
      </Button>}
    </>
  );
}
