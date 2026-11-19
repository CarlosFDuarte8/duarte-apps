export const volleyPermissionCatalog = [
  { id: "attendance.manage", module: "Encontros", label: "Confirmar e cancelar inscrições", description: "Gerenciar a presença de membros já cadastrados, inclusive após o prazo." },
  { id: "presence.manage", module: "Encontros", label: "Fazer e concluir a chamada", description: "Conferir comparecimento e corrigir a chamada dos encontros." },
  { id: "court.manage", module: "Encontros", label: "Controlar a quadra", description: "Registrar chegadas e saídas, montar times e controlar placar e rodízio." },
  { id: "guests.manage", module: "Encontros", label: "Gerenciar convidados", description: "Incluir, cancelar e liberar convidados, respeitando as regras de vagas e prioridade." },
  { id: "gate.print", module: "Encontros", label: "Imprimir a lista da portaria", description: "Consultar e imprimir nomes autorizados e convidados em espera." },
  { id: "members.review", module: "Membros", label: "Aprovar ou recusar novos membros", description: "Analisar solicitações de entrada, sem alterar dados pessoais ou turmas." },
  { id: "members.status", module: "Membros", label: "Ativar e inativar membros", description: "Alterar a disponibilidade de membros já aprovados, sem excluir cadastros." },
] as const;

export type VolleyPermission = typeof volleyPermissionCatalog[number]["id"];
export type VolleyAccess = { owner: boolean; permissions: VolleyPermission[]; name?: string; profileName?: string };
export type VolleyAccessProfile = { id: string; name: string; permissions: VolleyPermission[]; active: boolean };
export type VolleyStaffAccess = { member_id: string; user_id: string; profile_id: string; active: boolean; email: string; name: string; profileName: string };
export const ownerVolleyAccess: VolleyAccess = { owner: true, permissions: volleyPermissionCatalog.map(permission => permission.id) };
export function canAccess(access: VolleyAccess, permission: VolleyPermission) {
  return access.owner || access.permissions.includes(permission);
}
export function canManageGames(access: VolleyAccess) {
  return access.owner || access.permissions.some(permission => !permission.startsWith("members."));
}
