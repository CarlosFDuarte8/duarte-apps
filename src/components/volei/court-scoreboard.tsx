"use client";
import { useState, type ReactNode } from "react";
import { useVisibleClock } from "./use-visible-clock";
import {
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  elapsedCourtMs,
  formatCourtTime,
  type CourtAction,
  type CourtState,
} from "@/lib/volei/court";
import { VolleyCard } from "./page-frame";
import { VolleyConfirmation } from "./modal";
import styles from "./court-operations.module.css";

export function CourtScoreboard({
  state,
  pending,
  closed,
  act,
  feedback,
  scoreValues,
  setScore,
}: {
  state: CourtState;
  pending: boolean;
  closed: boolean;
  feedback?: ReactNode;
  scoreValues: string[];
  setScore: (team: number, value: string) => void;
  act: (action: CourtAction, onSuccess?: () => void) => void;
}) {
  const now = useVisibleClock(!closed && !!state.live?.startedAt);
  const [reset, setReset] = useState(false);
  const [finish, setFinish] = useState(false);
  const disabled =
    pending ||
    closed ||
    state.playing.some((index) => !state.teams[index].length);
  const [a, b] = state.playing;
  const scores = state.live?.scores ?? [0, 0, 0, 0];
  const winner = scores[a] === scores[b] ? null : scores[a] > scores[b] ? a : b;
  const running = !!state.live?.startedAt;
  const elapsed = elapsedCourtMs(
    state.live,
    now || (state.live?.startedAt ? Date.parse(state.live.startedAt) : 0),
  );
  return (
    <VolleyCard
      as="section"
      className={styles.scoreboard}
      aria-label="Placar da partida"
    >
      <div className={styles.scoreCaption}>
        <span>Partida {state.round + 1}</span>
        <span>
          {pending ? "Salvando…" : running ? "Em jogo" : "Cronômetro pausado"}
        </span>
      </div>
      <div className={styles.scoreTeams}>
        {state.playing.map((team) => (
          <div className={styles.scoreSide} key={team}>
            <h3>Time {String.fromCharCode(65 + team)}</h3>
            <Input
              data-variant="court-score"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{1,3}"
              maxLength={3}
              autoComplete="off"
              disabled={disabled}
              aria-label={`Pontos do Time ${String.fromCharCode(65 + team)}`}
              value={scoreValues[team]}
              onChange={(event) => setScore(team, event.currentTarget.value)}
              onBlur={() => setScore(team, String(scores[team]))}
              onFocus={(event) => event.currentTarget.select()}
            />
            <div>
              <Button
                variant="outline"
                size="icon"
                disabled={disabled || !scores[team]}
                aria-label={`Retirar ponto do Time ${String.fromCharCode(65 + team)}`}
                onClick={() => act({ type: "point", team, delta: -1 })}
              >
                <Minus aria-hidden="true" />
              </Button>
              <Button
                size="icon"
                disabled={disabled || scores[team] >= 999}
                aria-label={`Adicionar ponto ao Time ${String.fromCharCode(65 + team)}`}
                onClick={() => act({ type: "point", team, delta: 1 })}
              >
                <Plus aria-hidden="true" />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <p className={styles.hint}>
        Ajuste os pontos ou digite o resultado final. O placar será salvo ao
        encerrar a partida. Mantenha esta página aberta até finalizar.
      </p>
      <div className={styles.clock}>
        <div>
          <Timer aria-hidden="true" />
          <output aria-label="Tempo da partida" role="timer">
            {formatCourtTime(elapsed)}
          </output>
        </div>
        <div>
          <Button
            size="sm"
            disabled={disabled}
            onClick={() =>
              act({ type: "clock", command: running ? "pause" : "start" })
            }
          >
            {running ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" />
            )}
            {running ? "Pausar" : elapsed > 0 ? "Continuar" : "Iniciar"}
          </Button>
          <VolleyConfirmation
            open={reset}
            onOpenChange={setReset}
            busy={pending}
            title="Zerar o cronômetro?"
            description="O tempo desta partida volta a zero e fica pausado. O placar será mantido."
            confirmLabel="Zerar tempo"
            onConfirm={() =>
              act({ type: "clock", command: "reset" }, () => setReset(false))
            }
            trigger={
              <Button
                size="icon"
                variant="outline"
                disabled={disabled || (!elapsed && !running)}
                aria-label="Zerar cronômetro"
              >
                <RotateCcw aria-hidden="true" />
              </Button>
            }
          >
            {feedback}
          </VolleyConfirmation>
        </div>
      </div>
      <VolleyConfirmation
        open={finish}
        onOpenChange={setFinish}
        busy={pending}
        title={`Encerrar com ${scores[a]} × ${scores[b]}?`}
        description={`Vitória do Time ${winner === null ? "" : String.fromCharCode(65 + winner)}. O placar e o tempo serão salvos no histórico. O vencedor fica e o próximo time entra com placar e cronômetro zerados.`}
        confirmLabel="Confirmar resultado e rodízio"
        onConfirm={() => {
          if (winner !== null)
            act({ type: "winner", team: winner }, () => setFinish(false));
        }}
        trigger={
          <Button disabled={disabled || winner === null}>
            <Trophy aria-hidden="true" />
            Encerrar partida
            {winner !== null &&
              ` · Time ${String.fromCharCode(65 + winner)} venceu`}
          </Button>
        }
      >
        {feedback}
      </VolleyConfirmation>
      {winner === null && (
        <p className={styles.hint}>Desempate antes de encerrar a partida.</p>
      )}
    </VolleyCard>
  );
}
