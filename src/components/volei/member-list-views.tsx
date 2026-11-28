"use client";

import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  Cake,
  MoreHorizontal,
  Pencil,
  Phone,
  Star,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { VoleiMember } from "@/lib/volei/domain";
import { WEEKDAY_LABELS } from "@/lib/volei/frequency";
import {
  memberSortColumns,
  type MemberSortColumn,
} from "@/lib/volei/member-list";
import { displayPhone } from "@/lib/volei/phone";
import { ageLabel, ageOn, hasMinimumParticipantAge } from "@/lib/volei/profile";
import { LinkPending } from "./link-pending";
import { PersonAvatar } from "./person-avatar";
import { QuickSkillLevel } from "./quick-skill-level";
import styles from "./member-directory.module.css";

function MemberStatus({ member }: { member: VoleiMember }) {
  const status = member.membership_status ?? "approved";
  return (
    <span className={styles.statuses}>
      {member.birth_date && !hasMinimumParticipantAge(member.birth_date) && (
        <Badge variant="destructive">Nascimento: conferir idade mínima</Badge>
      )}
      {status === "pending" ? (
        <Badge variant="outline" className="vm-status-pending">
          Aprovação pendente
        </Badge>
      ) : status === "rejected" ? (
        <Badge variant="outline">Não aprovado</Badge>
      ) : (
        <Badge
          variant="secondary"
          data-member-active={
            (member.is_active && !member.blocked) || undefined
          }
        >
          {member.is_active ? "Ativo" : "Inativo"}
        </Badge>
      )}
      {status !== "approved" && !member.is_active && (
        <Badge variant="outline">Inativo</Badge>
      )}
      {member.requested_student_weekdays != null && (
        <Badge variant="outline">
          Aluno: conferir turma
          {member.requested_student_weekdays.length > 0 &&
            ` · ${member.requested_student_weekdays.map((day) => WEEKDAY_LABELS[day]).join(", ")}`}
        </Badge>
      )}
      {!!member.student_weekdays?.length &&
        !member.student_class_time &&
        member.requested_student_weekdays == null && (
          <Badge variant="outline">Aluno: conferir horário</Badge>
        )}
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

function MemberGroup({ member }: { member: VoleiMember }) {
  return (
    <Badge variant={member.is_core ? "secondary" : "outline"}>
      {member.is_core ? (
        <Star aria-hidden="true" />
      ) : (
        <Users aria-hidden="true" />
      )}
      {member.is_core ? "Principal" : "Regular"}
    </Badge>
  );
}

function MemberPreferences({ member }: { member: VoleiMember }) {
  return (
    <span className={styles.preferences}>
      <span>
        <CalendarDays aria-hidden="true" />
        {member.preferred_weekdays?.length
          ? member.preferred_weekdays
              .map((day) => WEEKDAY_LABELS[day])
              .join(", ")
          : "Sem dias fixos"}
      </span>
      {!!member.preferred_dates?.length && (
        <small>
          {member.preferred_dates.length}{" "}
          {member.preferred_dates.length === 1
            ? "data avulsa"
            : "datas avulsas"}
        </small>
      )}
    </span>
  );
}

function MemberActions({ member }: { member: VoleiMember }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Ações de ${member.name}`}
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="volley-app volley-action-menu"
          data-ui="quadra"
          sideOffset={4}
          align="end"
          collisionPadding={12}
        >
          <DropdownMenu.Item asChild>
            <Link
              href={`/admin/volei/membros/${member.id}`}
              aria-label={`Editar ${member.name}`}
            >
              <Pencil aria-hidden="true" />
              Editar
              <LinkPending />
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function MemberName({ member }: { member: VoleiMember }) {
  return (
    <Link href={`/admin/volei/membros/${member.id}`} className={styles.name}>
      {member.name}
      <LinkPending />
    </Link>
  );
}

/** Both layouts receive the same filtered, sorted and paginated records. */
export function MemberListViews({
  members,
  sortBy,
  order,
  onSort,
}: {
  members: VoleiMember[];
  sortBy: MemberSortColumn;
  order: string;
  onSort: (column: MemberSortColumn, direction: string) => void;
}) {
  return (
    <>
      <div className={styles.desktop}>
        <Table className={styles.table}>
          <TableCaption className="sr-only">
            Membros do vôlei, ordenados por{" "}
            {memberSortColumns
              .find((column) => column.key === sortBy)
              ?.label.toLowerCase()}
            , em ordem {order === "asc" ? "crescente" : "decrescente"}.
          </TableCaption>
          <TableHeader>
            <TableRow>
              {memberSortColumns.map(({ key, label, heading }) => (
                <TableHead
                  key={key}
                  scope="col"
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
                    className={styles.sortHeading}
                    onClick={() =>
                      onSort(
                        key,
                        sortBy === key && order === "asc" ? "desc" : "asc",
                      )
                    }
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
              <TableHead scope="col">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell>
                  <div className={styles.person}>
                    <PersonAvatar
                      name={member.name}
                      photoUrl={member.photo_url}
                    />
                    <div>
                      <MemberName member={member} />
                      <small
                        className={styles.age}
                        data-minor={
                          (ageOn(member.birth_date) ?? 18) < 18 || undefined
                        }
                      >
                        {ageLabel(member.birth_date)}
                      </small>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <span className={styles.phone}>
                    {member.phone
                      ? displayPhone(member.phone)
                      : "Não informado"}
                  </span>
                </TableCell>
                <TableCell>
                  <MemberStatus member={member} />
                </TableCell>
                <TableCell>
                  <MemberGroup member={member} />
                </TableCell>
                <TableCell>
                  <MemberPreferences member={member} />
                </TableCell>
                <TableCell>
                  <QuickSkillLevel
                    compact
                    id={member.id}
                    name={member.name}
                    level={member.skill_level}
                  />
                </TableCell>
                <TableCell>
                  <MemberActions member={member} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className={styles.cards} aria-label="Membros nesta página">
        {members.map((member) => {
          const age = ageOn(member.birth_date);
          const validAge =
            age !== null &&
            age > 0 &&
            (member.birth_date ?? "") >= "1900-01-01";
          return (
            <li key={member.id} className={styles.memberCard}>
              <div className={styles.cardPerson}>
                <PersonAvatar name={member.name} photoUrl={member.photo_url} />
                <div className={styles.cardIdentity}>
                  <div className={styles.nameAndAge}>
                    <MemberName member={member} />
                    <span
                      className={styles.inlineAge}
                      data-minor={(validAge && age < 18) || undefined}
                      aria-label={
                        validAge
                          ? `${age} anos${age < 18 ? ", menor de idade" : ""}`
                          : "Idade não informada"
                      }
                    >
                      <Cake aria-hidden="true" />
                      {validAge ? `${age} anos` : "N/I"}
                    </span>
                  </div>
                  <QuickSkillLevel
                    compact
                    id={member.id}
                    name={member.name}
                    level={member.skill_level}
                  />
                </div>
                <MemberActions member={member} />
              </div>
              <p className={styles.cardPhone}>
                <Phone aria-hidden="true" />
                <span>
                  {member.phone
                    ? displayPhone(member.phone)
                    : "Telefone não informado"}
                </span>
              </p>
              <div className={styles.cardDetails}>
                <MemberStatus member={member} />
                <MemberGroup member={member} />
                <MemberPreferences member={member} />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
