import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiPermission } from "@/lib/volei/access";
import { canAccess } from "@/lib/volei/permissions";
import { courtData } from "@/lib/volei/court-repository";
import { formatDate, today } from "@/lib/volei/domain";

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
      <CourtBoard
        eventId={id}
        date={formatDate(data.event.date)}
        version={data.version}
        state={data.state}
        roster={data.roster}
        waitingRoster={data.waitingRoster}
        addHref={!data.event.presence_closed_at && (canAccess(access,"attendance.manage") || canAccess(access,"guests.manage")) ? `/admin/volei/${id}#adicionar-participante` : undefined}
        concludeHref={canAccess(access,"presence.manage") ? `/admin/volei/frequencia/${id}` : undefined}
        notices={<NoticeFeed context={{ notices: notices.filter(notice => notice.print_at_game && notice.audience !== "minors"), issue: null }} readOnly />}
        maxTeams={data.event.max_teams ?? 3}
        ownerControls={access.owner}
        closed={!!data.event.presence_closed_at || data.event.date > today()}
      />
    </>
  );
}
