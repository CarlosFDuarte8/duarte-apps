"use client";
import { VolleyMetric, VolleyMetrics } from "./metric";
import { VolleyCard } from "@/components/volei/page-frame";


import { StudentFields } from "./student-fields";
import { BirthDateField } from "./birth-date-field";
import { PersonNameInput } from "./person-name-input";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Plus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MemberListControls } from "./member-list-controls";
import { VolleyIconLink } from "./icon-link";
import { defaultMemberFilters,selectMembers,memberSortColumns as sortColumns,type MemberFilters,type MemberSortColumn as SortColumn } from "@/lib/volei/member-list";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "@/components/ui/table";
import { addMember } from "@/app/admin/volei-actions";
import { displayPhone } from "@/lib/volei/phone";
import type { VoleiMember } from "@/lib/volei/domain";
import { WEEKDAY_LABELS } from "@/lib/volei/frequency";
import { PhoneInput } from "./phone-input";
import { useRun } from "./use-run";
import { LinkPending } from "./link-pending";
import { PersonAvatar } from "./person-avatar";
import { QuickSkillLevel } from "./quick-skill-level";
import { PendingSkillLevels } from "./pending-skill-levels";
import { ageLabel, ageOn, hasMinimumParticipantAge } from "@/lib/volei/profile";
import "./management.css";
import "./volei.css";
import "./members.css";

function MemberStatus({ member }: { member: VoleiMember }) {
  return (
    <span className="vm-member-statuses">
      {member.birth_date && !hasMinimumParticipantAge(member.birth_date) && <Badge variant="destructive">Nascimento: conferir idade mínima</Badge>}
      {member.membership_status === "pending" ? (
        <Badge variant="outline" className="vm-status-pending">
          Aprovação pendente
        </Badge>
      ) : member.membership_status === "rejected" ? (
        <Badge variant="outline">Não aprovado</Badge>
      ) : (
        <Badge variant="secondary">
          {member.is_active ? "Ativo" : "Inativo"}
        </Badge>
      )}
      {(member.membership_status ?? "approved") !== "approved" &&
        !member.is_active && <Badge variant="outline">Inativo</Badge>}
      {member.requested_student_weekdays != null && (
        <Badge variant="outline">Aluno: conferir turma{member.requested_student_weekdays.length > 0 && ` · ${member.requested_student_weekdays.map(day => WEEKDAY_LABELS[day]).join(", ")}`}</Badge>
      )}
      {!!member.student_weekdays?.length && !member.student_class_time && member.requested_student_weekdays == null && <Badge variant="outline">Aluno: conferir horário</Badge>}
      {!!member.student_weekdays?.length && (
        <Badge variant="secondary">
          Aluno ·{" "}
          {member.student_weekdays.map((day) => WEEKDAY_LABELS[day]).join(", ")}
        </Badge>
      )}
      {member.blocked && (
        <Badge variant="destructive" className="vm-status-blocked">
          Bloqueado
        </Badge>
      )}
    </span>
  );
}

export function MemberManager({ members, initialGroup = "todos" }: { members: VoleiMember[]; initialGroup?: "todos" | "pending" }) {
  const { run, pending, feedback } = useRun();
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<MemberFilters>({ ...defaultMemberFilters, group: initialGroup });
  const [isStudent, setIsStudent] = useState(false);
  const [studentDays, setStudentDays] = useState<number[]>([]);
  const [classTime, setClassTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [search, setSearch] = useState("");
  const group = filters.group;
  const setGroup = (value: string) => setFilters(current => ({ ...current,group: value }));
  const [order, setOrder] = useState("asc");
  const [sortBy, setSortBy] = useState<SortColumn>("name");
  const filtered = selectMembers(members,filters,search,sortBy,order);
  const pendingCount = members.filter(
    (m) => m.membership_status === "pending",
  ).length;
  const hasFilters = !!search.trim() || Object.entries(defaultMemberFilters).some(([key,value]) => filters[key as keyof MemberFilters] !== value);
  function clearFilters() { setSearch(""); setFilters({ ...defaultMemberFilters }); }

  return (
    <>
      <VolleyMetrics>
        <VolleyMetric onClick={() => setGroup("todos")} aria-pressed={group === "todos"} value={members.length} label="Todos" />
        <VolleyMetric onClick={() => setGroup("ativos")} aria-pressed={group === "ativos"} value={
              members.filter(
                (m) =>
                  m.is_active &&
                  !m.blocked &&
                  (m.membership_status ?? "approved") === "approved",
              ).length
            } label="Ativos" />
        <VolleyMetric onClick={() => setGroup("principal")} aria-pressed={group === "principal"} value={members.filter((m) => m.is_core).length} label="Principais" />
        <VolleyMetric tone={pendingCount ? "amber" : "blue"} onClick={() => setGroup(group === "pending" ? "todos" : "pending")} aria-pressed={group === "pending"} value={pendingCount} label="Pendentes" />
      </VolleyMetrics>

      <VolleyCard as="section"
        className="vm-members-panel"
        aria-labelledby="vm-members-heading"
      >
        <header className="vm-section-head vm-members-toolbar">
          <div>
            <h2 id="vm-members-heading">Lista de membros</h2>
            <p>Contatos e preferências do seu grupo, em um só lugar.</p>
          </div>
          <div className="vm-member-toolbar-actions">
            <PendingSkillLevels members={filtered} />
            <Button
            type="button"
            onClick={() => setCreating(!creating)}
            aria-expanded={creating}
            aria-controls="vm-create-member"
          >
            <Plus aria-hidden="true" />
            {creating ? "Fechar cadastro" : "Novo membro"}
            </Button>
          </div>
        </header>

        {creating && (
          <form
            id="vm-create-member"
            className="vm-create-member"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => addMember(name, phone, { isStudent, days: studentDays, classTime }, birthDate),
                () => {
                  setIsStudent(false);
                  setStudentDays([]);
                  setClassTime("");
                  setName("");
                  setPhone("");
                  setBirthDate("");
                  setCreating(false);
                },
              );
            }}
          >
            <h3>Cadastrar membro</h3>
            <div className="vm-create-fields">
              <label>
                Nome completo
                <PersonNameInput
                  autoFocus
                  value={name}
                  onChange={setName}
                  maxLength={100}
                  required
                  placeholder="Nome e sobrenome"
                />
              </label>
              <label>
                Telefone (opcional)
                <PhoneInput
                  value={phone}
                  onChange={setPhone}
                  aria-label="Telefone do novo membro"
                />
              </label>
              <BirthDateField value={birthDate} onChange={setBirthDate} disabled={pending} />
              <StudentFields
                isStudent={isStudent}
                days={studentDays}
                onStudentChange={setIsStudent}
                onDaysChange={setStudentDays}
                disabled={pending}
                classTime={classTime}
                onClassTimeChange={setClassTime}
              />
              <Button type="submit" loading={pending}>
                {pending ? "Salvando…" : "Cadastrar membro"}
              </Button>
            </div>
            {feedback}
          </form>
        )}

        <MemberListControls members={members} shown={filtered.length} search={search} onSearch={setSearch} filters={filters} onFilters={setFilters} sortBy={sortBy} order={order} onSort={(column,direction) => { setSortBy(column); setOrder(direction); }} />

        <TooltipProvider delayDuration={250}><Table className="vm-members-table" role="table">
          <TableCaption className="sr-only">
            Membros do vôlei, ordenados por{" "}
            {sortColumns
              .find((column) => column.key === sortBy)
              ?.label.toLowerCase()}
            , em ordem {order === "asc" ? "crescente" : "decrescente"}.
          </TableCaption>
          <TableHeader role="rowgroup">
            <TableRow role="row">
              {sortColumns.map(({ key, label, heading }) => (
                <TableHead
                  key={key}
                  scope="col"
                  role="columnheader"
                  aria-sort={
                    sortBy !== key
                      ? "none"
                      : order === "asc"
                        ? "ascending"
                        : "descending"
                  }
                >
                  <button
                    type="button"
                    className="vm-name-sort"
                    onClick={() => {
                      setSortBy(key);
                      setOrder(
                        sortBy === key && order === "asc" ? "desc" : "asc",
                      );
                    }}
                    aria-label={`Ordenar por ${label.toLowerCase()} em ordem ${sortBy === key && order === "asc" ? "decrescente" : "crescente"}`}
                  >
                    {heading}
                    {sortBy !== key ? (
                      <ArrowUpDown aria-hidden="true" />
                    ) : order === "asc" ? (
                      <ArrowDown aria-hidden="true" />
                    ) : (
                      <ArrowUp aria-hidden="true" />
                    )}
                  </button>
                </TableHead>
              ))}
              <TableHead scope="col" role="columnheader">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody role="rowgroup">
            {filtered.map((m) => (
              <TableRow key={m.id} role="row">
                <TableCell className="vm-member-name" role="cell">
                  <div className="vp-member-person">
                    <PersonAvatar name={m.name} photoUrl={m.photo_url} />
                    <div>
                      <Link href={`/admin/volei/membros/${m.id}`}>
                        {m.name}
                        <LinkPending />
                      </Link>
                      <small
                        className={`vp-member-age${(ageOn(m.birth_date) ?? 18) < 18 ? " is-minor" : ""}`}
                      >
                        {ageLabel(m.birth_date)}
                      </small>
                      <div className="vm-member-level"><QuickSkillLevel id={m.id} name={m.name} level={m.skill_level} /></div>
                    </div>
                  </div>
                </TableCell>
                <TableCell
                  data-label="Telefone"
                  className="vm-member-phone"
                  role="cell"
                >
                  {m.phone ? (
                    displayPhone(m.phone)
                  ) : (
                    <span className="vm-muted">Não informado</span>
                  )}
                </TableCell>
                <TableCell data-label="Situação" role="cell">
                  <MemberStatus member={m} />
                </TableCell>
                <TableCell data-label="Grupo" role="cell">
                  {m.is_core ? (
                    <Badge variant="secondary">Principal</Badge>
                  ) : (
                    <span className="vm-muted">Regular</span>
                  )}
                </TableCell>
                <TableCell
                  data-label="Preferências"
                  className="vm-member-days"
                  role="cell"
                >
                  <span>
                    {m.preferred_weekdays?.length
                      ? m.preferred_weekdays
                          .map((d) => WEEKDAY_LABELS[d])
                          .join(", ")
                      : "Sem dias fixos"}
                  </span>
                  {!!m.preferred_dates?.length && (
                    <small>
                      {m.preferred_dates.length}{" "}
                      {m.preferred_dates.length === 1
                        ? "data avulsa"
                        : "datas avulsas"}
                    </small>
                  )}
                </TableCell>
                <TableCell className="vm-member-action" role="cell">
                  <VolleyIconLink href={`/admin/volei/membros/${m.id}`} label={`Editar ${m.name}`} tooltip="Editar"><Pencil aria-hidden="true" /></VolleyIconLink>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow role="row">
                <TableCell colSpan={6} className="vm-members-empty" role="cell">
                  <Users aria-hidden="true" />
                  <h3>
                    {hasFilters
                      ? "Nenhum membro encontrado"
                      : "Seu grupo começa aqui"}
                  </h3>
                  <p>
                    {hasFilters
                      ? "Tente outro nome ou ajuste os filtros."
                      : "Cadastre o primeiro membro para organizar o grupo."}
                  </p>
                  {hasFilters && (
                    <Button variant="outline" onClick={clearFilters}>
                      Limpar filtros
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table></TooltipProvider>
      </VolleyCard>
    </>
  );
}
