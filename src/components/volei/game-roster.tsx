"use client";
import { personInitials } from "@/lib/volei/person-name";
import { VolleyCard, VolleySectionHeader } from "@/components/volei/page-frame";

import { participationTime } from "@/lib/volei/participation-time";
import { useMemo, useState } from "react";
import type { publicEvent } from "@/lib/volei/repository";
import { VolleyIcon } from "./volley-icon";
import "./game.css";
import { eventCapacity, eventFreeSlots } from "@/lib/volei/domain";
import { queueRules } from "@/lib/volei/queue";
import { Button } from "@/components/ui/button";
import { VolleyListFilters } from "./list-filters";
import { matchesName, matchesKind, participantKinds } from "@/lib/volei/list-search";
import { guestStandbyNotice } from "@/lib/volei/guest-policy";
type Game = NonNullable<Awaited<ReturnType<typeof publicEvent>>>;
export function GameRoster({
  game,
  updatedAt,
}: {
  game: Game;
  updatedAt: string;
}) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [tab, setTab] = useState<"confirmed" | "waiting" | "guests">(
    "confirmed",
  );
  const { capacity, reserved, confirmed, waiting, guests } = useMemo(() => {
    const capacity = eventCapacity(game.event);
    const reserved = game.attendance.filter(
      (p) => p.status === "reservado",
    ).length;
    const confirmed = [
      ...game.attendance
        .filter((p) => p.status === "confirmado")
        .map((p) => ({
          id: p.member_id,
          name: p.name,
          guest: false,
          released: true,
          departed: p.departed,
          student: p.student,
          confirmedAt: p.confirmed_at,
          at: p.registered_at,
        })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    const waiting = game.attendance
      .filter((p) => p.status === "espera")
      .map((p) => ({
        id: p.member_id,
        name: p.name,
        guest: false,
        released: false,
        departed: p.departed,
        student: p.student,
        confirmedAt: null,
        at: p.registered_at,
      }));
    const guests = [...game.guests]
      .filter((p) => ["espera", "confirmado"].includes(p.status))
      .sort(
        (a, b) =>
          a.registered_at.localeCompare(b.registered_at) ||
          a.queue_order - b.queue_order,
      )
      .map((p) => ({
        id: p.id,
        name: p.name,
        guest: true,
        released: p.status === "confirmado",
        departed: p.departed,
        student: false,
        confirmedAt: p.confirmed_at,
        at: p.registered_at,
      }));
    return { capacity, reserved, confirmed, waiting, guests };
  }, [game]);
  const selected =
    tab === "confirmed" ? confirmed : tab === "waiting" ? waiting : guests;
  const visible = selected.map((person, index) => ({ ...person, position: index + 1 }))
    .filter(person => matchesName(person.name, search) && matchesKind(person.guest, kind));
  return (
    <VolleyCard as="section" className="game-roster" id="lista-do-dia">
      <VolleySectionHeader eyebrow="PARTICIPANTES DO ENCONTRO" title="Quem vem para o jogo" actions={
        <span className="game-live">
          <span />
          Atualização a cada 30 s
        </span>
      } />
      <div className="game-capacity">
        <div>
          <strong>
            {game.occupied}
            <span> / {capacity} jogadores</span>
          </strong>
          <span>
            {eventFreeSlots(game.event, game.occupied, reserved)} vagas
            livres
          </span>
        </div>
        <progress
          max={capacity}
          value={game.occupied}
          aria-label={`${game.occupied} de ${capacity} vagas ocupadas`}
        />
        <small>
          {game.event.max_teams ?? 3} times de 6 · {capacity} jogadores
          {reserved > 0 &&
            ` · ${reserved} ${reserved === 1 ? "vaga reservada" : "vagas reservadas"}`}
        </small>
        <p className="game-update-time">
          Última atualização:{" "}
          <time dateTime={updatedAt}>
            {new Intl.DateTimeFormat("pt-BR", {
              timeZone: "America/Sao_Paulo",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }).format(new Date(updatedAt))}
          </time>
        </p>
      </div>
      <div
        className="game-roster-filters"
        role="group"
        aria-label="Exibir lista"
      >
        {(
          [
            ["confirmed", "Confirmados", confirmed.length],
            ["waiting", "Espera", waiting.length],
            ["guests", "Convidados", guests.length],
          ] as const
        ).map(([value, label, count]) => (
          <Button type="button" variant={tab === value ? "default" : "ghost"}
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {label}
            <span>{count}</span>
          </Button>
        ))}
      </div>
      {tab === "guests" && (
        <div className="game-notice is-warning">
          <VolleyIcon name="users" />
          <p>
            {game.event.allow_guests === false ? "Este encontro não autoriza novos convites nem liberações de convidados. As inscrições já registradas são exibidas para acompanhamento." : <>{guestStandbyNotice}{" "}
            {game.event.guests_open_at
              ? `A liberação só pode ocorrer a partir de ${new Date(game.event.guests_open_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}, após uma saída registrada.`
              : "O administrador registra a saída do membro antes de liberar o convidado."}</>}
          </p>
        </div>
      )}
      {tab === "waiting" && (
        <p className="game-description">
          {queueRules}
        </p>
      )}
      <VolleyListFilters search={search} onSearch={setSearch} filters={[{ label: "Tipo de participante", value: kind, onChange: setKind, options: participantKinds }]} shown={visible.length} total={selected.length} active={!!search || kind !== "all"} onClear={() => { setSearch(""); setKind("all"); }} />
      <div className="game-roster-content" aria-live="polite">
        {visible.length ? (
          <ol className="game-player-list">
            {visible.map((person) => {
              const time = participationTime(
                person.released ? "confirmado" : "espera",
                person.at,
                person.confirmedAt,
              );
              return (
                <li key={person.id}>
                  <span className="game-player-position">
                    {String(person.position).padStart(2, "0")}
                  </span>
                  <span className="game-player-avatar">
                    {personInitials(person.name)}
                  </span>
                  <div>
                    <strong>{person.name}</strong>
                    <small>
                      {person.departed ? "Saiu da quadra" : person.guest
                        ? person.released ? "Convidado · liberado para jogar" : game.event.allow_guests === false ? "Convidado · liberação desativada" : "Convidado · aguarda saída de membro e liberação"
                        : tab === "confirmed"
                          ? person.student
                            ? "Aluno confirmado"
                            : "Membro confirmado"
                          : person.student
                            ? "Aluno · aguardando uma vaga"
                            : "Aguardando uma vaga"}
                    </small>
                    {time && (
                      <small>
                        <time dateTime={time.dateTime}>{time.label}</time>
                      </small>
                    )}
                  </div>
                  <span
                    className={`game-player-mark ${!person.released ? "is-waiting" : ""}`}
                  >
                    <VolleyIcon
                      name={person.released ? "check" : "clock"}
                    />
                  </span>
                </li>
              );
            })}
          </ol>
        ) : selected.length ? <div className="game-empty"><h3>Nenhum participante encontrado</h3><p>Confira o nome ou limpe os filtros para ver a lista completa.</p></div> : (
          <div className="game-empty">
            <span className="game-empty-icon">
              <VolleyIcon name={tab === "confirmed" ? "ball" : "users"} />
            </span>
            <h3>
              {tab === "confirmed"
                ? "A primeira vaga pode ser sua"
                : tab === "waiting"
                  ? "Ninguém na espera por enquanto"
                  : "Nenhum convidado inscrito"}
            </h3>
            <p>
              {tab === "confirmed"
                ? "Confirme sua presença e comece a montar esse jogo."
                : "Quando alguém entrar na fila, aparecerá aqui."}
            </p>
          </div>
        )}
      </div>
      <footer className="game-roster-footer">
        <VolleyIcon name="shield" />A lista pública mostra nomes, vínculo de
        aluno e horários. Telefones ficam privados.
      </footer>
    </VolleyCard>
  );
}
