"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { FlaskConical, History, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CourtScoreboard } from "./court-scoreboard";
import { CourtParticipants } from "./court-participants";
import { CourtShuffle } from "./court-team-tools";
import { CourtTeams } from "./court-teams";
import { CourtPlayingTime } from "./court-playing-time";
import { VolleyCard } from "./page-frame";
import { VolleySegmentedControl } from "./segmented-control";
import type { CourtRosterPerson } from "@/lib/volei/court";
import type { useCourtOperations } from "./use-court-operations";
import styles from "./court-operations.module.css";

export function CourtGameMode({
  eventId,
  roster,
  waitingRoster,
  operations,
  closed,
  ownerControls,
  onExit,
  onTest,
  historyControl,
}: {
  eventId: string;
  roster: CourtRosterPerson[];
  waitingRoster: CourtRosterPerson[];
  operations: ReturnType<typeof useCourtOperations>;
  closed: boolean;
  ownerControls: boolean;
  onExit: () => void;
  onTest?: () => void;
  historyControl?: ReactNode;
}) {
  const [tab, setTab] = useState<"quadra" | "chegadas" | "saidas">("quadra");
  const state = operations.state;
  const active = state.arrivals.filter((person) => !person.departedAt);
  const last = state.history.at(-1);
  const history = historyControl ?? (
    <Button asChild variant="outline">
      <Link href={`/admin/volei/${eventId}/historico`}>
        <History aria-hidden="true" />
        Histórico das partidas
      </Link>
    </Button>
  );
  const name = (key: string) =>
    roster.find((person) => person.key === key)?.name ??
    state.arrivals.find((person) => person.key === key)?.name ??
    "Participante";
  return (
    <section
      className={styles.game}
      aria-label="Operação do modo jogo"
      aria-busy={operations.pending}
    >
      <header className={styles.liveHeader}>
        <div>
          <small>QUADRA · AO VIVO</small>
          <h2>Modo jogo</h2>
        </div>
        <div className={styles.secondary}>
          {process.env.NODE_ENV === "development" && onTest && (
            <Button
              variant="outline"
              disabled={operations.pending}
              onClick={onTest}
            >
              <FlaskConical aria-hidden="true" />
              Teste
            </Button>
          )}
          <Button
            variant="outline"
            disabled={operations.pending}
            onClick={onExit}
          >
            <X aria-hidden="true" />
            Sair
          </Button>
        </div>
      </header>
      <div className={styles.liveTabs}>
        <VolleySegmentedControl
          label="Ações do modo jogo"
          value={tab}
          onChange={setTab}
          options={[
            { value: "quadra", label: "Na quadra" },
            { value: "chegadas", label: "Chegadas" },
            { value: "saidas", label: "Saídas" },
          ]}
        />
      </div>
      {operations.feedback}
      <CourtPlayingTime state={state} roster={roster} />
      {operations.message && (
        <p role="status" className={styles.operationMessage}>
          {operations.message}
        </p>
      )}
      {closed && (
        <p className={styles.hint}>
          Somente consulta. Este jogo está encerrado ou ainda não chegou o dia.
        </p>
      )}
      {tab === "quadra" ? (
        <>
          {!state.started ? (
            <VolleyCard className={styles.start}>
              <h3>{active.length} participantes disponíveis</h3>
              <p>
                Registre as chegadas para sortear os times com quem está no
                local.
              </p>
              <CourtShuffle
                state={state}
                pending={operations.pending}
                closed={closed}
                act={operations.act}
              />
            </VolleyCard>
          ) : (
            <>
              <CourtScoreboard
                state={state}
                pending={operations.pending}
                closed={closed}
                act={operations.act}
                feedback={operations.feedback}
                scoreValues={operations.scoreValues}
                setScore={operations.setScore}
              />
              <VolleyCard className={styles.gameActions}>
                <h3>Ações do jogo</h3>
                <div className={styles.secondary}>
                  <CourtShuffle
                    state={state}
                    pending={operations.pending}
                    closed={closed}
                    act={operations.act}
                    feedback={operations.feedback}
                  />
                  {history}
                </div>
              </VolleyCard>
              <CourtTeams
                state={state}
                roster={roster}
                pending={operations.pending}
                closed={closed}
                live
                act={operations.act}
              />
              {last && (
                <p className={styles.hint}>
                  Última partida: Time {String.fromCharCode(65 + last.winner)}{" "}
                  venceu.
                  {last.borrowed.length > 0 &&
                    ` Entraram para completar: ${last.borrowed.map(name).join(", ")}.`}
                </p>
              )}
            </>
          )}
          {!state.started && history}
        </>
      ) : (
        <CourtParticipants
          key={tab}
          live
          departures={tab === "saidas"}
          roster={roster}
          waitingRoster={waitingRoster}
          operations={operations}
          closed={closed}
          ownerControls={ownerControls}
        />
      )}
    </section>
  );
}
