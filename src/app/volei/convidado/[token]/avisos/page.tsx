import { notFound } from "next/navigation";
import { VolleyPageHeader } from "@/components/volei/page-frame";
import { NoticeFeed } from "@/components/volei/notice-feed";
import { guestNoticeContext } from "@/lib/volei/notice-repository";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meus avisos | Vôlei",robots: { index: false,follow: false },referrer: "no-referrer" as const };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const context = await guestNoticeContext(token);
  if (!context) notFound();
  return <><VolleyPageHeader eyebrow="ACESSO PESSOAL DO CONVIDADO" title={`Avisos para ${context.name}`} description="Orientações da organização para você. Preserve este link pessoal." /><NoticeFeed context={context} showEmpty readOnly /></>;
}
