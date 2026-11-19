import { VolleyPageHeader } from "@/components/volei/page-frame";
import { AccessManager } from "@/components/volei/access-manager";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import type { VolleyAccessProfile, VolleyStaffAccess } from "@/lib/volei/permissions";
import { listMembers } from "@/lib/volei/repository";

export default async function Page({ searchParams }: { searchParams: Promise<{ membro?: string }> }) {
  const { client } = await requireVoleiAdmin();
  const [profiles, staff, members, params] = await Promise.all([
    client.from("volei_access_profiles").select("id,name,permissions,active").order("name"),
    client.rpc("volei_list_staff_access"),listMembers(client),searchParams,
  ]);
  if (profiles.error || staff.error) throw new Error("Não foi possível carregar os perfis e acessos.");
  return <><VolleyPageHeader eyebrow="ADMINISTRAÇÃO DO GRUPO" title="Acessos e perfis" description="Crie perfis com as permissões necessárias e escolha quais membros podem ajudar na organização." />
    <AccessManager profiles={(profiles.data ?? []) as VolleyAccessProfile[]} staff={(staff.data ?? []) as VolleyStaffAccess[]} members={members.filter(member => member.is_active && !member.blocked && member.membership_status === "approved").map(({ id, name }) => ({ id, name }))} initialMember={params.membro} />
  </>;
}
