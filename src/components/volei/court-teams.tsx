"use client";
import type {
  CourtAction,
  CourtRosterPerson,
  CourtState,
} from "@/lib/volei/court";
import { teamLevel } from "@/lib/volei/court";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VolleyCard } from "./page-frame";
import { PersonAvatar } from "./person-avatar";
import styles from "./court-operations.module.css";

export function CourtTeams({
  state,
  roster,
  pending,
  closed,
  live = false,
  act,
}: {
  state: CourtState;
  roster: CourtRosterPerson[];
  pending: boolean;
  closed: boolean;
  live?: boolean;
  act: (action: CourtAction) => void;
}) {
  const people = new Map(roster.map((person) => [person.key, person]));
  const name = (key: string) =>
    people.get(key)?.name ??
    state.arrivals.find((person) => person.key === key)?.name ??
    "Participante";
  const teams = live ? state.playing : state.teams.map((_, index) => index);
  const players = (index: number) => (
    <ul className={styles.teamPlayers}>
      {state.teams[index].map((key) => (
        <li key={key}>
          <PersonAvatar
            name={name(key)}
            photoUrl={people.get(key)?.photo_url}
          />
          <span>{name(key)}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div className={styles.teams} data-live={live || undefined}>
        {teams.map((index) => (
          <VolleyCard key={index} as="article" className={styles.team}>
            <header>
              <h3>Time {String.fromCharCode(65 + index)}</h3>
              <small>
                {state.teams[index].length}/6 ·{" "}
                {state.playing.includes(index)
                  ? "Jogando"
                  : state.waiting.find((index) => state.teams[index].length) ===
                      index
                    ? "Próximo"
                    : "Na fila"}
              </small>
            </header>
            {!live && (
              <small>
                Média de nível:{" "}
                {teamLevel(state.teams[index], roster).toFixed(1)}
              </small>
            )}
            {players(index)}
            {!state.teams[index].length && (
              <p>Aguardando as próximas chegadas.</p>
            )}
            {!live && state.playing.includes(index) && (
              <Button
                disabled={pending || closed || !state.teams[index].length}
                onClick={() => act({ type: "winner", team: index })}
              >
                <Trophy aria-hidden="true" />
                Time {String.fromCharCode(65 + index)} venceu
              </Button>
            )}
          </VolleyCard>
        ))}
      </div>
      {live &&
        state.waiting
          .filter((index) => state.teams[index].length)
          .map((index) => (
            <details className={styles.waitingTeam} key={index}>
              <summary>
                Time {String.fromCharCode(65 + index)} ·{" "}
                {state.teams[index].length}/6 aguardando
              </summary>
              {players(index)}
              {state.teams[index].length < 6 && (
                <p>
                  Completa com jogadores do perdedor, alternando quem continua.
                </p>
              )}
            </details>
          ))}
      <p className={styles.hint}>
        Fila de entrada:{" "}
        {state.waiting
          .filter((index) => state.teams[index].length)
          .map(
            (index) =>
              `Time ${String.fromCharCode(65 + index)} (${state.teams[index].length}/6)`,
          )
          .join(" → ") || "Sem time aguardando. Os dois times seguem jogando."}
      </p>
    </>
  );
}
