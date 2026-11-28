import { VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { requireVoleiAdmin as requireAdmin } from "@/lib/volei/auth";

import { MemberManager } from "@/components/volei/member-manager";
import { ImportLegacyMembers } from "@/components/volei/import-legacy";
import { listMembers } from "@/lib/volei/repository";
import { requireVoleiPermission } from "@/lib/volei/access";
import { managementMembers } from "@/lib/volei/management-data";
import { MemberPermissionsTable } from "@/components/volei/member-permissions-table";
import { CalendarDays, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function Page({ searchParams }: { searchParams: Promise<{ grupo?: string }> }) {
  const { grupo } = await searchParams;
  const session = await requireVoleiPermission("members.review","members.status");
  if (!session.access.owner) {
    const members = await managementMembers(session.client);
    return <><VolleyPageHeader title="Membros do grupo" description="Aprovação e disponibilidade dos membros, conforme as permissões do seu perfil." /><MemberPermissionsTable members={members} access={session.access} /></>;
  }
  const { client } = await requireAdmin();
  const members = await listMembers(client);
  return (
    <>
      <VolleyPageHeader
        density="directory"
        eyebrow="Vôlei"
        title="Membros do grupo"
        description="Consulte, cadastre e gerencie os membros do grupo."
        actions={
          <>
          <Button asChild variant="outline" size="sm"><Link href="/admin/volei/acessos"><ShieldCheck aria-hidden="true" />Acessos e perfis</Link></Button>
          <Button asChild variant="outline" size="sm"><Link href="/admin/volei"><CalendarDays aria-hidden="true" />Dias de jogo</Link></Button>
          </>
        }
      />
      <MemberManager members={members} initialGroup={grupo === "pending" ? "pending" : "todos"} />
      <details className="vm-legacy-import">
        <summary>Importar membros da lista antiga</summary>
        <ImportLegacyMembers />
      </details>
    </>
  );
}
