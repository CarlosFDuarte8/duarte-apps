"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { assignStaffAccess, renewStaffInvitation, revokeStaffAccess, saveAccessProfile } from "@/app/admin/volei-access-actions";
import { volleyPermissionCatalog, type VolleyAccessProfile, type VolleyPermission, type VolleyStaffAccess } from "@/lib/volei/permissions";
import { VolleyCard, VolleyFormCard, VolleySectionHeader } from "./page-frame";
import { useCopy, useRun } from "./use-run";
import "./management.css";

export function AccessManager({ profiles, staff, members, initialMember = "" }: {
  profiles: VolleyAccessProfile[];
  staff: VolleyStaffAccess[];
  members: { id: string; name: string }[];
  initialMember?: string;
}) {
  const { run, pending, feedback } = useRun({ revalidated: true });
  const { copy, copied } = useCopy();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState<VolleyPermission[]>([]);
  const [active, setActive] = useState(true);
  const [memberId, setMemberId] = useState(initialMember);
  const [profileId, setProfileId] = useState(staff.find(row => row.member_id === initialMember)?.profile_id ?? "");
  const [email, setEmail] = useState(staff.find(row => row.member_id === initialMember)?.email ?? "");
  const [invitation, setInvitation] = useState("");
  const [invitationRecipient, setInvitationRecipient] = useState("");
  const [existingAccount, setExistingAccount] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState("");
  function resetProfile() { setEditing(null); setName(""); setPermissions([]); setActive(true); }
  function resultLink(result: { activationPath?: string; existingAccount?: boolean }, recipient: string) {
    setInvitation(result.activationPath ? new URL(result.activationPath,window.location.origin).href : "");
    setInvitationRecipient(recipient);
    setExistingAccount(!!result.existingAccount);
  }
  return <div className="volley-form">
    {feedback}
    <VolleyCard as="section">
      <VolleySectionHeader title="Perfis de acesso" description="Escolha exatamente as tarefas permitidas. Apenas o administrador principal pode criar perfis e conceder acessos." />
      <div className="sc-table-wrap"><table className="sc-table">
        <thead><tr><th>Perfil</th><th>Permissões</th><th>Ação</th></tr></thead>
        <tbody>{profiles.map(profile => <tr key={profile.id}>
          <td>{profile.name} {!profile.active && <Badge variant="outline">Suspenso</Badge>}</td>
          <td>{profile.permissions.map(permission => volleyPermissionCatalog.find(item => item.id === permission)?.label).join(" · ")}</td>
          <td><Button variant="outline" disabled={pending} onClick={() => { setEditing(profile.id); setName(profile.name); setPermissions(profile.permissions); setActive(profile.active); }}>Editar {profile.name}</Button></td>
        </tr>)}</tbody>
      </table></div>
    </VolleyCard>
    <VolleyFormCard className="sc-form-card" onSubmit={event => {
      event.preventDefault();
      run(() => saveAccessProfile({ id: editing, name, permissions, active }),resetProfile);
    }}>
      <VolleySectionHeader title={editing ? "Editar perfil" : "Criar perfil"} description="Alterar ou suspender um perfil afeta imediatamente todos os auxiliares vinculados a ele." />
      <label>Nome do perfil *<Input required minLength={2} maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Aprovação de cadastros" disabled={pending} /></label>
      {["Encontros","Membros"].map(module => <fieldset key={module} className="volley-form va-permissions"><legend>{module}</legend>
        {volleyPermissionCatalog.filter(permission => permission.module === module).map(permission => <label key={permission.id} className="vl-check">
          <Checkbox checked={permissions.includes(permission.id)} disabled={pending} onCheckedChange={checked => setPermissions(current => checked === true ? [...current,permission.id] : current.filter(value => value !== permission.id))} />
          <span>{permission.label}<small className="vm-hint">{permission.description}</small></span>
        </label>)}
      </fieldset>)}
      <label className="vl-check"><Checkbox checked={active} onCheckedChange={checked => setActive(checked === true)} disabled={pending} /><span>Perfil ativo</span></label>
      <div className="vl-actions"><Button disabled={pending || !permissions.length}>Salvar perfil</Button>{editing && <Button type="button" variant="outline" onClick={resetProfile}>Criar outro perfil</Button>}</div>
    </VolleyFormCard>
    <VolleyFormCard className="sc-form-card" onSubmit={event => {
      event.preventDefault(); setInvitation(""); setExistingAccount(false);
      run(async () => { const result = await assignStaffAccess({ memberId, profileId, email }); if (!result.error) resultLink(result,`${members.find(member => member.id === memberId)?.name ?? "Auxiliar"} · ${email.trim()}`); return result; });
    }}>
      <VolleySectionHeader title="Vincular membro a um perfil" description="O auxiliar usa e-mail e senha próprios. O acesso pelo celular como participante continua separado." />
      <label>Membro *<NativeSelect required disabled={pending} value={memberId} onChange={event => {
        const selected = event.target.value; const access = staff.find(row => row.member_id === selected);
        setMemberId(selected); setProfileId(access?.profile_id ?? ""); setEmail(access?.email ?? ""); setInvitation(""); setExistingAccount(false);
      }}><option value="">Escolha um membro aprovado</option>{members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</NativeSelect></label>
      <label>Perfil de acesso *<NativeSelect required value={profileId} disabled={pending} onChange={event => setProfileId(event.target.value)}><option value="">Escolha um perfil ativo</option>{profiles.filter(profile => profile.active).map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</NativeSelect></label>
      <label>E-mail do auxiliar *<Input type="email" required value={email} maxLength={254} disabled={pending} autoComplete="off" onChange={event => setEmail(event.target.value)} /></label>
      <Button disabled={pending || !memberId || !profileId}>Salvar acesso do membro</Button>
      {existingAccount && <p role="status">Acesso vinculado. O auxiliar pode entrar em Acesso administrativo com a senha que já utiliza nesse e-mail.</p>}
    </VolleyFormCard>
    {invitation && <VolleyCard as="section" className="volley-form"><VolleySectionHeader title="Link de ativação" description={`Para ${invitationRecipient}. Compartilhe este link individual para o auxiliar definir a própria senha. O link é temporário e de uso único.`} /><Input aria-label="Link de ativação do auxiliar" readOnly value={invitation} /><Button type="button" onClick={() => copy(invitation)}>{copied ? "Link copiado" : "Copiar link de ativação"}</Button></VolleyCard>}
    <VolleyCard as="section"><VolleySectionHeader title="Membros com acesso" description="Revogar o acesso retira as permissões de gestão e preserva o cadastro do participante." />
      <div className="sc-table-wrap"><table className="sc-table"><thead><tr><th>Membro</th><th>Perfil e conta</th><th>Ações</th></tr></thead><tbody>{staff.map(access => <tr key={access.member_id}>
        <td>{access.name} {!access.active && <Badge variant="outline">Revogado</Badge>}{access.active && !members.some(member => member.id === access.member_id) && <Badge variant="outline">Membro indisponível</Badge>}</td><td>{access.profileName}{!profiles.find(profile => profile.id === access.profile_id)?.active && <Badge variant="outline">Perfil suspenso</Badge>}<small className="vm-hint">{access.email}</small></td>
        <td>{access.active && <div className="vl-actions">
          <Button variant="outline" disabled={pending} onClick={() => run(async () => { const result = await renewStaffInvitation(access.member_id); if (!result.error) resultLink(result,`${access.name} · ${access.email}`); return result; })}>Gerar novo link</Button>
          {confirmRevoke === access.member_id ? <><span>Revogar o acesso de {access.name}?</span><Button variant="destructive" disabled={pending} onClick={() => run(() => revokeStaffAccess(access.member_id),() => { setConfirmRevoke(""); setInvitation(""); })}>Confirmar revogação</Button><Button variant="ghost" onClick={() => setConfirmRevoke("")}>Manter acesso</Button></> : <Button variant="outline" onClick={() => setConfirmRevoke(access.member_id)} disabled={pending}>Revogar acesso</Button>}
        </div>}</td>
      </tr>)}</tbody></table></div>
      {!staff.length && <p>Nenhum auxiliar vinculado ainda.</p>}
    </VolleyCard>
  </div>;
}
