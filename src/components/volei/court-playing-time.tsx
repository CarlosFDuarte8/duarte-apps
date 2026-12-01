"use client";
import { useMemo, useState } from "react";
import { useVisibleClock } from "./use-visible-clock";
import {
  playingMilliseconds,
  formatCourtTime,
  type CourtState,
  type CourtRosterPerson,
} from "@/lib/volei/court";
import styles from "./organization.module.css";
export function CourtPlayingTime({
  state,
  roster,
}: {
  state: CourtState;
  roster: CourtRosterPerson[];
}) {
  const [open, setOpen] = useState(false);
  const now = useVisibleClock(open && !!state.live?.startedAt);
  const names = useMemo(
    () =>
      new Map([
        ...state.arrivals.map((person) => [person.key, person.name] as const),
        ...roster.map((person) => [person.key, person.name] as const),
      ]),
    [roster, state.arrivals],
  );
  const fallback = state.live?.startedAt ? Date.parse(state.live.startedAt) : 0;
  const totals = open ? playingMilliseconds(state, now ?? fallback) : {};
  const keys = new Set([
    ...state.arrivals.map((row) => row.key),
    ...Object.keys(totals),
  ]);
  const rows = [...keys]
    .map((key) => ({
      key,
      name: names.get(key) ?? "Participante",
      ms: totals[key] ?? 0,
    }))
    .sort((a, b) => b.ms - a.ms || a.name.localeCompare(b.name, "pt-BR"));
  return (
    <details
      className={styles.stack}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Tempo de quadra por jogador</summary>
      <p className="volley-muted">
        Conta apenas com o cronômetro em andamento, incluindo substituições e
        rodízio. Começa a registrar ao iniciar o cronômetro nesta versão. Tempos
        anteriores não são estimados.
      </p>
      {open && (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.key} className={styles.row}>
              {row.name} · {formatCourtTime(row.ms)}
            </li>
          ))}
        </ul>
      )}
      {!state.playingTime && (
        <p>Inicie o cronômetro de uma partida para começar a contagem.</p>
      )}
    </details>
  );
}
