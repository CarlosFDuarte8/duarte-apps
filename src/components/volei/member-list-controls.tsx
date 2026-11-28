"use client";

import { useId, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { NativeSelect } from "@/components/ui/native-select";
import type { VoleiMember } from "@/lib/volei/domain";
import { WEEKDAY_LABELS } from "@/lib/volei/frequency";
import {
  defaultMemberFilters,
  memberGroupOptions,
  memberClassOptions,
  memberSortColumns,
  matchesMemberFilters,
  type MemberFilters,
  type MemberSortColumn,
} from "@/lib/volei/member-list";
import { VolleyFilterSheet } from "./filter-sheet";
import styles from "./member-directory.module.css";

export function MemberListControls({
  members,
  shown,
  search,
  onSearch,
  filters,
  onFilters,
  sortBy,
  order,
  onSort,
}: {
  members: VoleiMember[];
  shown: number;
  search: string;
  onSearch: (value: string) => void;
  filters: MemberFilters;
  onFilters: (value: MemberFilters) => void;
  sortBy: MemberSortColumn;
  order: string;
  onSort: (column: MemberSortColumn, direction: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const chips: { key: keyof MemberFilters; label: string }[] = [];
  if (filters.group !== "todos")
    chips.push({
      key: "group",
      label:
        memberGroupOptions.find((option) => option.value === filters.group)
          ?.label ?? filters.group,
    });
  if (filters.preferredDay !== "")
    chips.push({
      key: "preferredDay",
      label: `Preferência: ${WEEKDAY_LABELS[Number(filters.preferredDay)]}`,
    });
  if (filters.classDay !== "")
    chips.push({
      key: "classDay",
      label: `Aula: ${WEEKDAY_LABELS[Number(filters.classDay)]}`,
    });
  if (filters.classStatus !== "all")
    chips.push({
      key: "classStatus",
      label:
        memberClassOptions.find(
          (option) => option.value === filters.classStatus,
        )?.label ?? filters.classStatus,
    });
  const draftCount = members.filter((member) =>
    matchesMemberFilters(member, draft, search),
  ).length;
  const active = !!search.trim() || !!chips.length;
  function clear() {
    onSearch("");
    onFilters({ ...defaultMemberFilters });
  }
  return (
    <div className={styles.controls}>
      <div className={styles.controlsBar}>
        <div className={styles.searchField}>
          <label className="sr-only" htmlFor={`${id}-search`}>
            Buscar membro
          </label>
          <InputGroup>
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              id={`${id}-search`}
              type="search"
              placeholder="Buscar por nome ou telefone…"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              aria-describedby={`${id}-results`}
              autoComplete="off"
            />
          </InputGroup>
        </div>
        <div className={styles.sortField}>
          <label htmlFor={`${id}-sort`}>Ordenar por</label>
          <NativeSelect
            id={`${id}-sort`}
            value={`${sortBy}:${order}`}
            onChange={(event) => {
              const [column, direction] = event.target.value.split(":");
              onSort(column as MemberSortColumn, direction);
            }}
          >
            {memberSortColumns.flatMap(({ key, label }) => [
              <option key={`${key}:asc`} value={`${key}:asc`}>
                {label} ·{" "}
                {key === "phone" || key === "level" ? "crescente" : "A–Z"}
              </option>,
              <option key={`${key}:desc`} value={`${key}:desc`}>
                {label} ·{" "}
                {key === "phone" || key === "level" ? "decrescente" : "Z–A"}
              </option>,
            ])}
          </NativeSelect>
        </div>
        <VolleyFilterSheet
          mobileBottom
          open={open}
          onOpenChange={(value) => {
            if (value) setDraft({ ...filters });
            setOpen(value);
          }}
          shown={draftCount}
          onApply={() => onFilters({ ...draft })}
          onClear={() => setDraft({ ...defaultMemberFilters })}
          trigger={
            <Button type="button" variant="outline">
              <SlidersHorizontal aria-hidden="true" />
              Filtros
              {chips.length > 0 && (
                <Badge
                  variant="secondary"
                  aria-label={`${chips.length} filtros ativos`}
                >
                  {chips.length}
                </Badge>
              )}
            </Button>
          }
        >
          <div className="volley-filter-field">
            <label htmlFor={`${id}-group`}>Grupo e situação</label>
            <NativeSelect
              id={`${id}-group`}
              value={draft.group}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  group: event.target.value,
                }))
              }
            >
              {memberGroupOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="volley-filter-field">
            <label htmlFor={`${id}-preferred`}>Dia preferido para jogar</label>
            <NativeSelect
              id={`${id}-preferred`}
              value={draft.preferredDay}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  preferredDay: event.target.value,
                }))
              }
            >
              <option value="">Qualquer dia</option>
              {WEEKDAY_LABELS.map((label, day) => (
                <option key={day} value={day}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <fieldset className="volley-field-group">
            <legend>Turma do aluno</legend>
            <div className="volley-filter-field">
              <label htmlFor={`${id}-class-status`}>Situação da turma</label>
              <NativeSelect
                id={`${id}-class-status`}
                value={draft.classStatus}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    classStatus: event.target.value,
                    classDay:
                      event.target.value === "none" ? "" : current.classDay,
                  }))
                }
              >
                {memberClassOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="volley-filter-field">
              <label htmlFor={`${id}-class-day`}>Dia de aula</label>
              <NativeSelect
                id={`${id}-class-day`}
                disabled={draft.classStatus === "none"}
                value={draft.classDay}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    classDay: event.target.value,
                  }))
                }
              >
                <option value="">Qualquer dia de aula</option>
                {WEEKDAY_LABELS.map((label, day) => (
                  <option key={day} value={day}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <p className="volley-muted">
              O dia de aula considera turmas validadas e declarações pendentes.
              Use a situação da turma para separar esses cadastros. O dia
              preferido para jogar é um filtro independente.
            </p>
          </fieldset>
        </VolleyFilterSheet>
      </div>
      {chips.length > 0 && (
        <div className={styles.chips} aria-label="Filtros aplicados">
          {chips.map((chip) => (
            <Button
              key={chip.key}
              type="button"
              variant="secondary"
              size="sm"
              aria-label={`Remover filtro: ${chip.label}`}
              onClick={() =>
                onFilters({
                  ...filters,
                  [chip.key]: defaultMemberFilters[chip.key],
                })
              }
            >
              {chip.label}
              <X aria-hidden="true" />
            </Button>
          ))}
        </div>
      )}
      <div className={styles.results}>
        <p id={`${id}-results`} role="status" aria-live="polite">
          {shown} de {members.length} membros
        </p>
        {active && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            Limpar filtros
          </Button>
        )}
      </div>
    </div>
  );
}
