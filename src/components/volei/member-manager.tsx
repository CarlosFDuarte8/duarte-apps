"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, Hourglass, Plus, Star, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addMember } from "@/app/admin/volei-actions";
import type { VoleiMember } from "@/lib/volei/domain";
import {
  defaultMemberFilters,
  selectMembers,
  type MemberFilters,
  type MemberSortColumn,
} from "@/lib/volei/member-list";
import { paginate } from "@/lib/volei/pagination";
import { BirthDateField } from "./birth-date-field";
import { MemberListControls } from "./member-list-controls";
import { MemberListViews } from "./member-list-views";
import { VolleyMetric, VolleyMetrics } from "./metric";
import { VolleyCard } from "./page-frame";
import { VolleyPagination } from "./pagination";
import { PendingSkillLevels } from "./pending-skill-levels";
import { PersonNameInput } from "./person-name-input";
import { PhoneInput } from "./phone-input";
import { StudentFields } from "./student-fields";
import { useRun } from "./use-run";
import "./management.css";
import "./volei.css";
import "./members.css";
import styles from "./member-directory.module.css";

export function MemberManager({
  members,
  initialGroup = "todos",
}: {
  members: VoleiMember[];
  initialGroup?: "todos" | "pending";
}) {
  const { run, pending, feedback } = useRun();
  const [creating, setCreating] = useState(false);
  const createForm = useRef<HTMLFormElement>(null);
  const [filters, setFilters] = useState<MemberFilters>({
    ...defaultMemberFilters,
    group: initialGroup,
  });
  const [isStudent, setIsStudent] = useState(false);
  const [studentDays, setStudentDays] = useState<number[]>([]);
  const [classTime, setClassTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState("asc");
  const [sortBy, setSortBy] = useState<MemberSortColumn>("name");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const filtered = selectMembers(members, filters, search, sortBy, order);
  const pagination = paginate(filtered, page, pageSize);
  const pendingCount = members.filter(
    (member) => member.membership_status === "pending",
  ).length;
  const hasFilters =
    !!search.trim() ||
    Object.entries(defaultMemberFilters).some(
      ([key, value]) => filters[key as keyof MemberFilters] !== value,
    );

  useEffect(() => {
    if (creating)
      createForm.current?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [creating]);

  function changeFilters(value: MemberFilters) {
    setFilters(value);
    setPage(1);
  }
  function changeSearch(value: string) {
    setSearch(value);
    setPage(1);
  }
  function changeSort(column: MemberSortColumn, direction: string) {
    setSortBy(column);
    setOrder(direction);
    setPage(1);
  }
  function clearFilters() {
    changeSearch("");
    changeFilters({ ...defaultMemberFilters });
  }
  function changePage(value: number) {
    setPage(value);
    document
      .getElementById("vm-members-heading")
      ?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  const setGroup = (group: string) => changeFilters({ ...filters, group });

  return (
    <div className={styles.directory}>
      <VolleyMetrics density="compact">
        <VolleyMetric
          density="compact"
          icon={<Users />}
          onClick={() => setGroup("todos")}
          aria-pressed={filters.group === "todos"}
          value={members.length}
          label="Todos"
        />
        <VolleyMetric
          density="compact"
          tone="green"
          icon={<CircleCheck />}
          onClick={() => setGroup("ativos")}
          aria-pressed={filters.group === "ativos"}
          value={
            members.filter(
              (member) =>
                member.is_active &&
                !member.blocked &&
                (member.membership_status ?? "approved") === "approved",
            ).length
          }
          label="Ativos"
        />
        <VolleyMetric
          density="compact"
          icon={<Star />}
          onClick={() => setGroup("principal")}
          aria-pressed={filters.group === "principal"}
          value={members.filter((member) => member.is_core).length}
          label="Principais"
        />
        <VolleyMetric
          density="compact"
          tone={pendingCount ? "amber" : "blue"}
          icon={<Hourglass />}
          onClick={() =>
            setGroup(filters.group === "pending" ? "todos" : "pending")
          }
          aria-pressed={filters.group === "pending"}
          value={pendingCount}
          label="Pendentes"
        />
      </VolleyMetrics>

      <VolleyCard
        as="section"
        className={styles.panel}
        aria-labelledby="vm-members-heading"
      >
        <header className={styles.header}>
          <div>
            <h2 id="vm-members-heading">Lista de membros</h2>
            <p className={styles.description}>
              Contatos e preferências do seu grupo, em um só lugar.
            </p>
            <p className={styles.mobileCount}>
              {members.length} {members.length === 1 ? "membro" : "membros"}
            </p>
          </div>
          <div className={styles.headerActions}>
            <PendingSkillLevels members={filtered} />
            <Button
              className={styles.desktopCreate}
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
            ref={createForm}
            id="vm-create-member"
            className={`vm-create-member ${styles.createForm}`}
            onSubmit={(event) => {
              event.preventDefault();
              run(
                () =>
                  addMember(
                    name,
                    phone,
                    { isStudent, days: studentDays, classTime },
                    birthDate,
                  ),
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
            <div className={styles.createHeading}>
              <h3>Cadastrar membro</h3>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Fechar cadastro"
                disabled={pending}
                onClick={() => setCreating(false)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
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
              <BirthDateField
                value={birthDate}
                onChange={setBirthDate}
                disabled={pending}
              />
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

        <MemberListControls
          members={members}
          shown={filtered.length}
          search={search}
          onSearch={changeSearch}
          filters={filters}
          onFilters={changeFilters}
          sortBy={sortBy}
          order={order}
          onSort={changeSort}
        />
        {filtered.length ? (
          <MemberListViews
            members={pagination.items}
            sortBy={sortBy}
            order={order}
            onSort={changeSort}
          />
        ) : (
          <div className={styles.empty}>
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
          </div>
        )}
        <VolleyPagination
          {...pagination}
          total={filtered.length}
          pageSize={pageSize}
          onPage={changePage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </VolleyCard>
      <Button
        className={styles.fab}
        type="button"
        size="icon"
        aria-label="Novo membro"
        aria-expanded={creating}
        aria-controls="vm-create-member"
        onClick={() => {
          setCreating(true);
          if (creating) createForm.current?.scrollIntoView({ block: "start" });
        }}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
