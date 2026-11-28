import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VolleyCard, VolleyPageHeader, VolleySectionHeader } from "@/components/volei/page-frame";
import { NoticeManager } from "@/components/volei/notice-manager";
import { GuardianReviewForm } from "@/components/volei/guardian-review-form";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import type { GuardianReview, ManagedNotice, NoticeRecipient } from "@/lib/volei/notices";
import { ageOn } from "@/lib/volei/profile";
import { listMembers } from "@/lib/volei/repository";

export default async function Page({ searchParams }: { searchParams: Promise<{ jogo?: string }> }) {
  const { client } = await requireVoleiAdmin();
  const params = await searchParams;
  const eventId = params.jogo && /^[a-f0-9-]{36}$/.test(params.jogo) ? params.jogo : null;
  const [notices,reviews,members,attendance,recipients,targets] = await Promise.all([
    client.from("volei_notices").select("id,title,body,body_document,audience,mode,status,starts_on,ends_on,document_url,print_at_game,revision").order("updated_at",{ ascending: false }),
    client.from("volei_guardian_reviews").select("member_id,guardian_presented,declaration_received,updated_at"),listMembers(client),
    eventId ? client.from("volei_attendance").select("member_id").eq("event_id",eventId).in("status",["confirmado","espera"]) : Promise.resolve({ data: null,error: null }),
    client.rpc("volei_notice_recipient_options"),
    client.from("volei_notice_recipients").select("notice_id,member_id,guest_id"),
  ]);
  if (notices.error || reviews.error || attendance.error || recipients.error || targets.error) throw new Error("Não foi possível carregar a central administrativa de avisos.");
  const managed = (notices.data ?? []).map(notice => ({ ...notice,
    member_ids: (targets.data ?? []).filter(row => row.notice_id === notice.id && row.member_id).map(row => row.member_id),
    guest_ids: (targets.data ?? []).filter(row => row.notice_id === notice.id && row.guest_id).map(row => row.guest_id),
  })) as ManagedNotice[];
  const present = attendance.data ? new Set(attendance.data.map(row => row.member_id)) : null;
  const minors = members.filter(member => { const age = ageOn(member.birth_date); return age !== null && age < 18 && (!present || present.has(member.id)); });
  return <><VolleyPageHeader eyebrow="ORGANIZAÇÃO DO GRUPO" title="Central de avisos" description="Publique orientações e ajuste as exigências depois de conversar com a direção." actions={<><Button asChild variant="outline"><Link href="/admin/volei">Voltar ao painel</Link></Button><Button asChild variant="outline"><Link href="/volei/avisos">Ver central pública</Link></Button></>} />
    <NoticeManager notices={managed} recipients={(recipients.data ?? []) as NoticeRecipient[]} />
    <VolleyCard as="section" id="conferencia"><VolleySectionHeader title="Responsáveis e declarações" description={present ? "Conferência privada dos menores inscritos neste encontro. Nenhuma dessas informações aparece na lista pública ou na impressão." : "Registre apenas o que você conferiu presencialmente. A exigência depende do modo escolhido em cada aviso; informar ou pedir ciência não exige estes dois controles."} />
      <div className="vn-list">{minors.map(member => <article key={member.id} className="volley-form vn-item"><div><h3>{member.name}</h3><Link className="underline" href={`/admin/volei/membros/${member.id}`}>Abrir cadastro</Link></div><GuardianReviewForm memberId={member.id} initial={reviews.data?.find(row => row.member_id === member.id) as GuardianReview | undefined} /></article>)}</div>
      {!minors.length && <p>Nenhum menor com nascimento informado nesta seleção.</p>}
    </VolleyCard>
  </>;
}
