"use client";

import { useState } from "react";
import {
  Check,
  LogOut,
  Phone,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { DropdownMenu } from "radix-ui";
import type { CourtRosterPerson, CourtState } from "@/lib/volei/court";
import {
  matchesKind,
  matchesName,
  participantKinds,
} from "@/lib/volei/list-search";
import { skillLabels } from "@/lib/volei/profile";
import { displayPhone } from "@/lib/volei/phone";
import { paginate } from "@/lib/volei/pagination";
import { VolleyCard } from "./page-frame";
import { VolleyModal, VolleyConfirmation } from "./modal";
import { VolleyPagination } from "./pagination";
import { PersonAvatar } from "./person-avatar";
import { QuickSkillLevel } from "./quick-skill-level";
import { VolleySegmentedControl } from "./segmented-control";
import type { useCourtOperations } from "./use-court-operations";
import styles from "./court-operations.module.css";

type Operations = ReturnType<typeof useCourtOperations>;

function ParticipantRow({
  person,
  state,
  selectable,
  selected,
  onSelect,
  operations,
  closed,
  ownerControls,
  departures,
}: {
  person: CourtRosterPerson;
  state: CourtState;
  selectable: boolean;
  selected: boolean;
  onSelect: () => void;
  operations: Operations;
  closed: boolean;
  ownerControls: boolean;
  departures: boolean;
}) {
  const [emergency, setEmergency] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const arrival = state.arrivals.find((arrival) => arrival.key === person.key);
  const present = !!arrival && !arrival.departedAt;
  const processing = operations.processing.includes(person.key);
  const busy = operations.pending || closed;
  return (
    <li
      className={styles.personRow}
      data-selected={selected || undefined}
      aria-busy={processing}
    >
      {selectable && (
        <label className={styles.checkTarget}>
          <Checkbox
            checked={selected}
            disabled={busy || present}
            onCheckedChange={onSelect}
            aria-label={`Selecionar ${person.name}`}
          />
        </label>
      )}
      <PersonAvatar name={person.name} photoUrl={person.photo_url} />
      <div className={styles.personCopy}>
        <strong>{person.name}</strong>
        <div className={styles.personMeta}>
          {person.guest && <span className={styles.guest}>Convidado</span>}
          {ownerControls ? (
            <QuickSkillLevel
              inline
              id={person.id}
              name={person.name}
              guest={person.guest}
              level={person.skill}
              disabled={operations.pending || closed}
            />
          ) : (
            <small>{skillLabels[person.skill ?? 0]}</small>
          )}
          {ownerControls && (
            <VolleyModal
              open={emergency}
              onOpenChange={setEmergency}
              title={`Emergência de ${person.name}`}
              description="Informação privada para contato em caso de necessidade."
              trigger={
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Emergência de ${person.name}`}
                >
                  <Phone aria-hidden="true" />
                </Button>
              }
            >
              {person.emergency_phone ? (
                <div className="volley-form">
                  <strong>
                    {person.emergency_name || "Contato de emergência"}
                  </strong>
                  {person.emergency_relationship && (
                    <p>{person.emergency_relationship}</p>
                  )}
                  <Button asChild variant="outline">
                    <a href={`tel:${person.emergency_phone}`}>
                      {displayPhone(person.emergency_phone)}
                    </a>
                  </Button>
                </div>
              ) : (
                <p>Contato de emergência não informado.</p>
              )}
            </VolleyModal>
          )}
        </div>
        {selected && !processing && (
          <small className={styles.selectedLabel}>
            Selecionado para confirmar
          </small>
        )}
      </div>
      <div className={styles.personAction}>
        {departures || present ? (
          <>
            {!departures && (
              <span className={styles.arrived}>
                <Check aria-hidden="true" />
                Chegou
              </span>
            )}
            <VolleyConfirmation
              open={leaving}
              onOpenChange={setLeaving}
              busy={operations.pending}
              title={`Registrar saída de ${person.name}?`}
              description="A presença será mantida. A vaga na quadra será ajustada com quem está aguardando, seguindo o rodízio atual."
              confirmLabel="Registrar saída"
              onConfirm={() =>
                operations.act({ type: "leave", key: person.key }, () =>
                  setLeaving(false),
                )
              }
              trigger={
                <Button
                  variant="outline"
                  size={departures ? "sm" : "icon"}
                  disabled={busy}
                  aria-label={`Registrar saída de ${person.name}`}
                >
                  <LogOut aria-hidden="true" />
                  {departures && "Saída"}
                </Button>
              }
            >
              {operations.feedback}
            </VolleyConfirmation>
          </>
        ) : selectable ? (
          <Button
            size="sm"
            loading={processing}
            disabled={busy}
            aria-label={`Registrar chegada de ${person.name}`}
            onClick={() => operations.act({ type: "arrive", key: person.key })}
          >
            {processing
              ? "Registrando…"
              : arrival?.departedAt
                ? "Voltou"
                : "Marcar"}
          </Button>
        ) : (
          <span className={styles.waiting}>Aguarda vaga</span>
        )}
      </div>
    </li>
  );
}

/** Shared call list for the normal screen and the live overlay. Waiters are never eligible. */
export function CourtParticipants({
  roster,
  waitingRoster,
  operations,
  closed,
  ownerControls,
  departures = false,
  live = false,
  concludeHref,
}: {
  roster: CourtRosterPerson[];
  waitingRoster: CourtRosterPerson[];
  operations: Operations;
  closed: boolean;
  ownerControls: boolean;
  departures?: boolean;
  live?: boolean;
  concludeHref?: string;
}) {
  const [tab, setTab] = useState<"confirmed" | "waiting">("confirmed");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selection, setSelection] = useState<string[]>([]);
  const present = new Set(
    operations.state.arrivals
      .filter((arrival) => !arrival.departedAt)
      .map((arrival) => arrival.key),
  );
  const selected = selection.filter(
    (key) => !present.has(key) && roster.some((person) => person.key === key),
  );
  const source = departures
    ? roster.filter((person) => present.has(person.key))
    : tab === "confirmed"
      ? roster
      : waitingRoster;
  const filtered = source.filter(
    (person) =>
      matchesName(person.name, search) && matchesKind(person.guest, kind),
  );
  const eligible =
    !departures && tab === "confirmed"
      ? filtered.filter((person) => !present.has(person.key))
      : [];
  const pagination = paginate(filtered, page, pageSize);
  const allSelected =
    eligible.length > 0 &&
    eligible.every((person) => selected.includes(person.key));
  const active = !!search.trim() || kind !== "all";
  return (
    <div
      className={styles.call}
      data-batch-active={selected.length > 0 || undefined}
      data-live={live || undefined}
    >
      {!departures && !live && (
        <VolleySegmentedControl
          label="Lista de participantes"
          value={tab}
          onChange={(value) => {
            setTab(value);
            setPage(1);
          }}
          options={[
            { value: "confirmed", label: `Confirmados (${roster.length})` },
            { value: "waiting", label: `Aguardando (${waitingRoster.length})` },
          ]}
        />
      )}
      <VolleyCard className={styles.callPanel}>
        <div className={styles.searchBar}>
          <InputGroup>
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Buscar participante"
              placeholder="Buscar por nome…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </InputGroup>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button
                size="icon"
                variant="outline"
                aria-label="Filtrar participantes"
                data-active={kind !== "all" || undefined}
              >
                <SlidersHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                className="volley-app volley-action-menu"
                data-ui="quadra"
                align="end"
                sideOffset={4}
                collisionPadding={12}
              >
                <DropdownMenu.RadioGroup
                  value={kind}
                  onValueChange={(value) => {
                    setKind(value);
                    setPage(1);
                  }}
                >
                  {participantKinds.map((option) => (
                    <DropdownMenu.RadioItem
                      key={option.value}
                      value={option.value}
                      className={styles.filterOption}
                    >
                      <DropdownMenu.ItemIndicator>
                        <Check aria-hidden="true" />
                      </DropdownMenu.ItemIndicator>
                      {option.label}
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
        <div className={styles.selectionTools}>
          {!departures && (live || tab === "confirmed") && (
            <label>
              <Checkbox
                disabled={closed || operations.pending || !eligible.length}
                checked={
                  allSelected
                    ? true
                    : eligible.some((person) => selected.includes(person.key))
                      ? "indeterminate"
                      : false
                }
                onCheckedChange={() =>
                  setSelection((current) =>
                    allSelected
                      ? current.filter(
                          (key) =>
                            !eligible.some((person) => person.key === key),
                        )
                      : [
                          ...new Set([
                            ...current,
                            ...eligible.map((person) => person.key),
                          ]),
                        ],
                  )
                }
              />
              Selecionar elegíveis ({eligible.length})
            </label>
          )}
          {active && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch("");
                setKind("all");
                setPage(1);
              }}
            >
              <X aria-hidden="true" />
              Limpar filtros
            </Button>
          )}
        </div>
        {!departures && !live && tab === "waiting" && (
          <p className={styles.hint}>
            A chegada só fica disponível após a confirmação da vaga. A lista de
            espera não autoriza entrada.
          </p>
        )}
        <ul
          aria-label={
            departures ? "Participantes no local" : "Participantes do jogo"
          }
          className={styles.people}
        >
          {pagination.items.map((person) => (
            <ParticipantRow
              key={person.key}
              person={person}
              state={operations.state}
              selectable={!departures && (live || tab === "confirmed")}
              selected={selected.includes(person.key)}
              onSelect={() =>
                setSelection((current) =>
                  current.includes(person.key)
                    ? current.filter((key) => key !== person.key)
                    : [...current, person.key],
                )
              }
              operations={operations}
              closed={closed}
              ownerControls={ownerControls}
              departures={departures}
            />
          ))}
        </ul>
        {!filtered.length && (
          <p className={styles.empty}>
            {active
              ? "Nenhum participante corresponde aos filtros."
              : departures
                ? "Nenhum participante no local para registrar saída."
                : tab === "waiting"
                  ? "Nenhum participante aguardando vaga."
                  : "Nenhum participante confirmado para este jogo."}
          </p>
        )}
        <VolleyPagination
          {...pagination}
          total={filtered.length}
          pageSize={pageSize}
          label="Paginação dos participantes"
          onPage={setPage}
          onPageSize={(value) => {
            setPageSize(value);
            setPage(1);
          }}
        />
      </VolleyCard>
      {concludeHref && (
        <Button asChild variant="outline">
          <a href={concludeHref}>Conferir e concluir a chamada</a>
        </Button>
      )}
      {selected.length > 0 && (
        <div
          className={styles.batchBar}
          role="region"
          aria-label="Chegadas selecionadas"
          data-live={live || undefined}
        >
          <span aria-live="polite">{selected.length} selecionado(s)</span>
          <Button
            variant="ghost"
            size="sm"
            disabled={operations.pending}
            onClick={() => setSelection([])}
          >
            Limpar seleção
          </Button>
          <Button
            loading={operations.pending}
            disabled={closed}
            onClick={() =>
              operations.arrive(selected, (completed) =>
                setSelection((current) =>
                  current.filter((key) => !completed.includes(key)),
                ),
              )
            }
          >
            Confirmar chegadas ({selected.length})
          </Button>
        </div>
      )}
    </div>
  );
}
