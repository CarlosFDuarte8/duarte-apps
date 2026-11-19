import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import {
  getMember,
  memberPointLogs,
  listGuestProfiles,
} from "@/lib/volei/repository";
import { GuestDirectory } from "@/components/volei/guest-directory";

import { Button } from "@/components/ui/button";
import { MemberEditor } from "@/components/volei/member-editor";
import { GuardianReviewForm } from "@/components/volei/guardian-review-form";
import { ageOn } from "@/lib/volei/profile";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { client } = await requireVoleiAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const member = await getMember(client, id);
  if (!member) notFound();
  const log = await memberPointLogs(client, id);
  const guests = await listGuestProfiles(client, id);
  const minor = (ageOn(member.birth_date) ?? 18) < 18;
  const review = minor ? await client.from("volei_guardian_reviews").select("guardian_presented,declaration_received,updated_at").eq("member_id",id).maybeSingle() : null;
  if (review?.error) throw new Error("Não foi possível carregar a conferência do responsável.");

  return (
    <>
      <VolleyPageHeader
        eyebrow="Vôlei · Membros"
        title="Editar membro"
        description="Gerencie o contato, a aprovação e as preferências deste membro. As configurações são privadas."
        actions={
          <>
          <Button asChild variant="outline"><Link href={`/admin/volei/acessos?membro=${id}`}>Permissões de acesso</Link></Button>
          <Button asChild variant="outline">
            <Link href="/admin/volei/membros">← Voltar para membros</Link>
          </Button>
          </>
        }
      />
      <MemberEditor key={member.id} member={member} log={log} />
      {minor && <VolleyCard as="section" className="volley-form"><h2>Responsável e declaração</h2><p>Conferência privada da organização. A exigência para novas inscrições é definida na Central de avisos.</p><GuardianReviewForm memberId={id} initial={review?.data ?? undefined} /></VolleyCard>}
      <VolleyCard as="section">
        <h2 className="vm-editor-heading">Convidados deste membro</h2>
        <GuestDirectory guests={guests} />
      </VolleyCard>
    </>
  );
}
