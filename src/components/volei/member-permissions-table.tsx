"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { manageMemberStatus } from "@/app/admin/volei-member-management-actions";
import type { VoleiMember } from "@/lib/volei/domain";
import { canAccess, type VolleyAccess } from "@/lib/volei/permissions";
import { matchesName } from "@/lib/volei/list-search";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { VolleyListFilters } from "./list-filters";
import { useRun } from "./use-run";
import "./management.css";

export function MemberPermissionsTable({ members, access }: { members: VoleiMember[]; access: VolleyAccess }) {
  const { run,pending,feedback } = useRun({ revalidated: true });
  const [search,setSearch] = useState("");
  const [group,setGroup] = useState(canAccess(access,"members.review") ? "pending" : "all");
  const [confirm,setConfirm] = useState("");
  const visible = members.filter(member => matchesName(member.name,search) && (group === "all" || group === "inactive" ? group === "all" || !member.is_active : member.membership_status === group));
  return <VolleyCard as="section">
    <VolleySectionHeader title="Cadastros do grupo" description="Seu perfil permite apenas as ações disponíveis abaixo. Dados pessoais, turmas e permissões de acesso continuam reservados ao administrador principal." />
    {feedback}
    <VolleyListFilters search={search} onSearch={setSearch} filters={[{ label: "Situação do cadastro", value: group, onChange: setGroup, options: [{ value: "all", label: "Todos" },{ value: "pending", label: "Aguardando aprovação" },{ value: "approved", label: "Aprovados" },{ value: "rejected", label: "Recusados" },{ value: "inactive", label: "Inativos" }] }]} shown={visible.length} total={members.length} active={!!search || group !== "all"} onClear={() => { setSearch(""); setGroup("all"); }} />
    <div className="sc-table-wrap"><table className="sc-table"><thead><tr><th>Membro</th><th>Situação</th><th>Ações permitidas</th></tr></thead><tbody>{visible.map(member => <tr key={member.id}>
      <td>{member.name}</td><td><Badge variant="outline">{member.membership_status === "pending" ? "Aguardando aprovação" : member.membership_status === "rejected" ? "Recusado" : member.is_active ? "Ativo" : "Inativo"}</Badge></td>
      <td><div className="vl-actions">
        {canAccess(access,"members.review") && member.membership_status !== "approved" && <>
          <Button disabled={pending} onClick={() => run(() => manageMemberStatus({ memberId: member.id, action: "approve" }))}>Aprovar {member.name}</Button>
          {member.membership_status === "pending" && <Button variant="outline" disabled={pending} onClick={() => run(() => manageMemberStatus({ memberId: member.id, action: "reject" }))}>Recusar</Button>}
        </>}
        {canAccess(access,"members.status") && member.membership_status === "approved" && (member.is_active ? confirm === member.id ? <>
          <span>Inativar {member.name}?</span><Button variant="destructive" disabled={pending} onClick={() => run(() => manageMemberStatus({ memberId: member.id, action: "deactivate" }),() => setConfirm(""))}>Confirmar inativação</Button><Button variant="ghost" onClick={() => setConfirm("")}>Manter ativo</Button>
        </> : <Button variant="outline" disabled={pending} onClick={() => setConfirm(member.id)}>Inativar {member.name}</Button> : <Button variant="outline" disabled={pending} onClick={() => run(() => manageMemberStatus({ memberId: member.id, action: "activate" }))}>Ativar {member.name}</Button>)}
      </div></td>
    </tr>)}</tbody></table></div>
    {!visible.length && <p>Nenhum cadastro corresponde aos filtros.</p>}
  </VolleyCard>;
}
