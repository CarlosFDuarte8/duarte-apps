import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VolleyPageHeader } from "@/components/volei/page-frame";
import { NoticeFeed } from "@/components/volei/notice-feed";
import { currentPlayer } from "@/lib/volei/player-session";
import { ownNoticeContext,publicNotices } from "@/lib/volei/notice-repository";

export const dynamic = "force-dynamic";
export const metadata = { title: "Central de avisos | Vôlei" };
export default async function Page() {
  const player = await currentPlayer();
  const context = player ? await ownNoticeContext(player.id) : { notices: await publicNotices(),issue: null };
  return <><VolleyPageHeader eyebrow="ORIENTAÇÕES DO GRUPO" title="Central de avisos" description="Orientações da organização para os participantes e responsáveis." actions={<Button asChild variant="outline"><Link href="/volei">Voltar aos jogos</Link></Button>} />
    <NoticeFeed context={context} identified={!!player} showEmpty />
  </>;
}
