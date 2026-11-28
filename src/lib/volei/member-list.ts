import type { VoleiMember } from "./domain";
import { WEEKDAY_LABELS } from "./frequency";
import { ageOn,hasMinimumParticipantAge } from "./profile";

export const memberSortColumns = [
  { key: "name",label: "Nome",heading: "Membro" },{ key: "phone",label: "Telefone",heading: "Telefone" },
  { key: "status",label: "Situação",heading: "Situação" },{ key: "group",label: "Grupo",heading: "Grupo" },
  { key: "preferences",label: "Preferências",heading: "Preferências" },
  { key: "level",label: "Nível",heading: "Nível" },
] as const;
export type MemberSortColumn = (typeof memberSortColumns)[number]["key"];
export const memberGroupOptions = [
  { value: "todos",label: "Todos os membros" },{ value: "pending",label: "Aprovação pendente" },
  { value: "student-class-pending",label: "Turmas aguardando validação" },{ value: "principal",label: "Grupo principal" },
  { value: "ativos",label: "Ativos" },{ value: "inativos",label: "Inativos" },{ value: "bloqueados",label: "Bloqueados" },
  { value: "rejected",label: "Não aprovados" },{ value: "minors",label: "Menores de 18 anos" },
  { value: "adults",label: "18 anos ou mais" },{ value: "missing-birth",label: "Nascimento não informado" },
  { value: "invalid-age",label: "Nascimento: conferir idade mínima" },
];
export const memberClassOptions = [
  { value: "all",label: "Todas as situações" },{ value: "validated",label: "Turma validada" },
  { value: "pending",label: "Aguardando validação" },{ value: "none",label: "Não é aluno" },
];
export type MemberFilters = { group: string; preferredDay: string; classDay: string; classStatus: string };
export const defaultMemberFilters: MemberFilters = { group: "todos",preferredDay: "",classDay: "",classStatus: "all" };

export function memberClassPending(member: VoleiMember) {
  return member.requested_student_weekdays != null || (!!member.student_weekdays?.length && !member.student_class_time);
}
function matchesGroup(member: VoleiMember,group: string) {
  const age = ageOn(member.birth_date);
  switch (group) {
    case "pending": return member.membership_status === "pending";
    case "rejected": return member.membership_status === "rejected";
    case "principal": return member.is_core;
    case "ativos": return member.is_active && !member.blocked && (member.membership_status ?? "approved") === "approved";
    case "inativos": return !member.is_active;
    case "bloqueados": return member.blocked;
    case "minors": return age !== null && age < 18;
    case "adults": return age !== null && age >= 18;
    case "missing-birth": return age === null;
    case "invalid-age": return !!member.birth_date && !hasMinimumParticipantAge(member.birth_date);
    case "student-class-pending": return memberClassPending(member);
    default: return true;
  }
}
export function matchesMemberFilters(member: VoleiMember,filters: MemberFilters,search: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
  const query = search.trim(); const digits = query.replace(/\D/g,"");
  if (!normalize(member.name).includes(normalize(query)) && !(digits && (member.phone ?? "").replace(/\D/g,"").includes(digits))) return false;
  if (!matchesGroup(member,filters.group) || filters.preferredDay && !member.preferred_weekdays?.includes(Number(filters.preferredDay))) return false;
  const approved = member.student_weekdays ?? []; const requested = member.requested_student_weekdays;
  const pending = memberClassPending(member);
  if (filters.classStatus === "validated" && (!approved.length || !member.student_class_time || pending)) return false;
  if (filters.classStatus === "pending" && !pending) return false;
  if (filters.classStatus === "none" && (approved.length || requested?.length || pending)) return false;
  const days = filters.classStatus === "pending" ? requested ?? approved : filters.classStatus === "validated" ? approved : [...approved,...(requested ?? [])];
  return !filters.classDay || days.includes(Number(filters.classDay));
}
function sortValue(member: VoleiMember,column: MemberSortColumn) {
  switch (column) {
    case "name": return member.name;
    case "phone": return (member.phone ?? "").replace(/\D/g,"");
    case "status": return [member.membership_status === "pending" ? "Aprovação pendente" : member.membership_status === "rejected" ? "Não aprovado" : member.is_active ? "Ativo" : "Inativo",member.blocked ? "Bloqueado" : ""].join(" ");
    case "group": return member.is_core ? "Principal" : "Regular";
    case "preferences": return `${member.preferred_weekdays?.length ? member.preferred_weekdays.map(day => WEEKDAY_LABELS[day]).join(", ") : "Sem dias fixos"} ${member.preferred_dates?.length ?? 0}`;
    case "level": return member.skill_level ? String(member.skill_level) : "";
  }
}
export function selectMembers(members: VoleiMember[],filters: MemberFilters,search: string,column: MemberSortColumn,order: string) {
  return members.filter(member => matchesMemberFilters(member,filters,search)).sort((a,b) => {
    const first = sortValue(a,column); const second = sortValue(b,column);
    if (!first && second) return 1; if (first && !second) return -1;
    return (order === "asc" ? 1 : -1)*first.localeCompare(second,"pt-BR",{ sensitivity: "base",numeric: true }) || a.name.localeCompare(b.name,"pt-BR",{ sensitivity: "base" }) || a.id.localeCompare(b.id);
  });
}
