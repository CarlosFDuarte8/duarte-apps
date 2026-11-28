import { VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import {
  getMember,
  memberPointLogs,
  listGuestProfiles,
  memberGuestHistory,
} from "@/lib/volei/repository";
import { GuestDirectory } from "@/components/volei/guest-directory";

import { Button } from "@/components/ui/button";
import { MemberEditor } from "@/components/volei/member-editor";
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
  const minor = (ageOn(member.birth_date) ?? 18) < 18;
  const [log, guests, review,guestHistory] = await Promise.all([
    memberPointLogs(client, id),
    listGuestProfiles(client, id),
    minor
      ? client
          .from("volei_guardian_reviews")
          .select("guardian_presented,declaration_received,updated_at")
          .eq("member_id", id)
          .maybeSingle()
      : Promise.resolve(null),
    memberGuestHistory(client,id),
  ]);
  if (review?.error)
    throw new Error("Não foi possível carregar a conferência do responsável.");

  return (
    <>
      <VolleyPageHeader
        eyebrow="Vôlei · Membros"
        title="Editar membro"
        description="Gerencie o contato, a aprovação e as preferências deste membro. As configurações são privadas."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/admin/volei/acessos?membro=${id}`}>
                Permissões de acesso
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/volei/membros">← Voltar para membros</Link>
            </Button>
          </>
        }
      />
      <MemberEditor
        key={member.id}
        member={member}
        log={log}
        guestCount={guests.length}
        guests={<GuestDirectory guests={guests} />}
        guardianReview={review?.data ?? undefined}
        guestHistory={guestHistory.length ? <GuestDirectory guests={guestHistory} /> : undefined}
      />
    </>
  );
}
