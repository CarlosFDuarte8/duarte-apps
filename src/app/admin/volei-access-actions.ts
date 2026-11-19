"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { serviceClient } from "@/lib/escalas/supabase";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { accessProfileSchema, staffAssignmentSchema } from "@/lib/volei/access-input";
import type { VolleyStaffAccess } from "@/lib/volei/permissions";

type Result = { error: string; activationPath?: string; existingAccount?: boolean };
function refresh() { revalidatePath("/admin/volei","layout"); }
function failure(error: { code?: string; message?: string } | null, fallback: string): Result {
  return { error: error?.code === "P0001" ? error.message ?? fallback : error?.code === "23505" ? "Este nome de perfil ou acesso já está em uso." : fallback };
}
function activationPath(hash: string, type: "invite" | "recovery") {
  return `/volei/ativar-acesso?${new URLSearchParams({ token_hash: hash, type })}`;
}
export async function saveAccessProfile(input: unknown): Promise<Result> {
  const { client } = await requireVoleiAdmin();
  const parsed = accessProfileSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  const { error } = await client.rpc("volei_save_access_profile", { p_id: p.id, p_name: p.name, p_permissions: p.permissions, p_active: p.active });
  if (error) return failure(error,"Não foi possível salvar o perfil.");
  refresh(); return { error: "" };
}
export async function assignStaffAccess(input: unknown): Promise<Result> {
  const { client } = await requireVoleiAdmin();
  const parsed = staffAssignmentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  const args = { p_member: p.memberId, p_profile: p.profileId, p_email: p.email };
  const checked = await client.rpc("volei_check_staff_assignment",args);
  if (checked.error) return failure(checked.error,"Não foi possível conferir este acesso.");
  const auth = serviceClient().auth.admin;
  let needsInvitation = !checked.data;
  if (checked.data) {
    const account = await auth.getUserById(checked.data);
    if (account.error || !account.data.user) return { error: "Não foi possível conferir a conta do auxiliar." };
    needsInvitation = !account.data.user.email_confirmed_at;
  }
  let invitation: string | undefined;
  if (needsInvitation) {
    // Generate a link for the owner to share; this does not send an email.
    const generated = await auth.generateLink({ type: "invite", email: p.email });
    if (generated.error || !generated.data.properties?.hashed_token) return { error: "Não foi possível criar o convite de acesso. Confira o e-mail e tente novamente." };
    invitation = activationPath(generated.data.properties.hashed_token,"invite");
  }
  const saved = await client.rpc("volei_save_staff_access",args);
  // An ambiguous response may have committed. Do not delete the Auth account.
  if (saved.error) return failure(saved.error,"Não recebemos a confirmação do vínculo. Atualize a lista antes de tentar novamente.");
  refresh(); return { error: "", activationPath: invitation, existingAccount: !needsInvitation };
}
export async function revokeStaffAccess(memberId: string): Promise<Result> {
  const { client } = await requireVoleiAdmin();
  if (!z.uuid().safeParse(memberId).success) return { error: "Membro inválido." };
  const { error } = await client.rpc("volei_revoke_staff_access",{ p_member: memberId });
  if (error) return failure(error,"Não foi possível revogar o acesso.");
  refresh(); return { error: "" };
}
export async function renewStaffInvitation(memberId: string): Promise<Result> {
  const { client } = await requireVoleiAdmin();
  if (!z.uuid().safeParse(memberId).success) return { error: "Membro inválido." };
  const listed = await client.rpc("volei_list_staff_access");
  if (listed.error) return failure(listed.error,"Não foi possível consultar o acesso.");
  const access = (listed.data as VolleyStaffAccess[]).find(row => row.member_id === memberId && row.active);
  if (!access) return { error: "Este membro não tem um acesso ativo." };
  const checked = await client.rpc("volei_check_staff_assignment",{ p_member: memberId, p_profile: access.profile_id, p_email: access.email });
  if (checked.error || checked.data !== access.user_id) return failure(checked.error,"Não foi possível conferir este acesso.");
  const auth = serviceClient().auth.admin;
  const account = await auth.getUserById(access.user_id);
  if (account.error || !account.data.user) return { error: "Conta de acesso não encontrada." };
  const type = account.data.user.email_confirmed_at ? "recovery" : "invite";
  const generated = await auth.generateLink({ type, email: access.email });
  if (generated.error || !generated.data.properties?.hashed_token) return { error: "Não foi possível gerar um novo link de ativação." };
  return { error: "", activationPath: activationPath(generated.data.properties.hashed_token,type) };
}
