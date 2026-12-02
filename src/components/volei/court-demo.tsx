"use client";
import { useId, useState } from "react";
import { History, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { createCourtDemo } from "@/lib/volei/court-demo";
import { formatCourtTime } from "@/lib/volei/court";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { CourtGameMode } from "./court-game-mode";
import { useCourtOperations } from "./use-court-operations";
import styles from "./court-operations.module.css";

function Simulation({
  teams,
  onRestart,
  onExit,
}: {
  teams: 3 | 4;
  onRestart: (teams: 3 | 4) => void;
  onExit: () => void;
}) {
  const [demo] = useState(() => createCourtDemo(teams));
  const [showHistory, setShowHistory] = useState(false);
  const teamsId = useId();
  const operations = useCourtOperations("demo", demo.state, 0, {
    simulationRoster: demo.roster,
  });
  return (
    <div className={styles.game}>
      <VolleyCard as="section">
        <VolleySectionHeader
          title="Modo de teste · Desenvolvimento"
          description="Participantes fictícios. Chegadas, saídas, placar e rodízio ficam somente nesta simulação. Ao sair, tudo é descartado."
        />
        <div className={styles.secondary}>
          <div>
            <label htmlFor={teamsId}>Times no teste</label>
            <NativeSelect
              id={teamsId}
              value={teams}
              onChange={(event) =>
                onRestart(Number(event.target.value) === 4 ? 4 : 3)
              }
            >
              <option value="3">3 times · 18 participantes</option>
              <option value="4">4 times · 24 participantes</option>
            </NativeSelect>
          </div>
          <Button variant="outline" onClick={() => onRestart(teams)}>
            <RotateCcw aria-hidden="true" />
            Reiniciar teste
          </Button>
        </div>
        <p className={styles.hint}>
          Já há 12 chegadas simuladas. Na aba Chegadas, marque os demais para
          testar o rodízio com mais times.
        </p>
      </VolleyCard>
      <CourtGameMode
        eventId="demo"
        roster={demo.roster}
        waitingRoster={[]}
        operations={operations}
        closed={false}
        ownerControls={false}
        onExit={onExit}
        historyControl={
          <Button
            variant="outline"
            onClick={() => setShowHistory((value) => !value)}
          >
            <History aria-hidden="true" />
            Histórico do teste
          </Button>
        }
      />
      {showHistory && (
        <VolleyCard as="section" aria-label="Histórico do teste">
          <h3>Histórico do teste</h3>
          {!operations.state.history.length && (
            <p>Nenhuma partida simulada encerrada.</p>
          )}
          {operations.state.history.map((match) => (
            <p key={match.round}>
              Partida {match.round} · Time{" "}
              {String.fromCharCode(65 + match.winner)} venceu ·{" "}
              {match.result?.scores
                .map(
                  (row) =>
                    `${String.fromCharCode(65 + row.team)}: ${row.points}`,
                )
                .join(" × ")}{" "}
              · {formatCourtTime((match.result?.durationSeconds ?? 0) * 1000)}
            </p>
          ))}
        </VolleyCard>
      )}
    </div>
  );
}

export function CourtDemo({ onExit }: { onExit: () => void }) {
  const [scene, setScene] = useState({ teams: 3 as 3 | 4, revision: 0 });
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <Simulation
      key={scene.revision}
      teams={scene.teams}
      onExit={onExit}
      onRestart={(teams) =>
        setScene((current) => ({ teams, revision: current.revision + 1 }))
      }
    />
  );
}
