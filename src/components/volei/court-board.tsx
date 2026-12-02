"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ChevronRight,
  Circle,
  ClipboardCheck,
  History,
  FlaskConical,
  Hourglass,
  LogOut,
  Play,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CourtRosterPerson, CourtState } from "@/lib/volei/court";
import { VolleyCard, VolleyPageHeader } from "./page-frame";
import { VolleyMetric, VolleyMetrics } from "./metric";
import { LoadingStatus } from "./activity";
import { CourtParticipants } from "./court-participants";
import { CourtShuffle, CourtTeamTools } from "./court-team-tools";
import { CourtTeams } from "./court-teams";
import { CourtPlayingTime } from "./court-playing-time";
import { GameOverlay } from "./game-overlay";
import { useCourtOperations } from "./use-court-operations";
import "./court.css";
import styles from "./court-operations.module.css";

const CourtGameMode = dynamic(() => import("./court-game-mode").then(module => module.CourtGameMode), {
  loading: () => <LoadingStatus message="Abrindo modo jogo…" />,
});
const CourtDemo = process.env.NODE_ENV === "development" ? dynamic(() => import("./court-demo").then(module => module.CourtDemo), {
  loading: () => <LoadingStatus message="Preparando modo de teste…" />,
}) : null;

export function CourtBoard({
  eventId,
  date,
  state,
  version,
  roster,
  waitingRoster = [],
  closed,
  maxTeams,
  ownerControls = true,
  addHref,
  concludeHref,
  notices,
}: {
  eventId: string;
  date: string;
  state: CourtState;
  version: number;
  roster: CourtRosterPerson[];
  waitingRoster?: CourtRosterPerson[];
  closed: boolean;
  maxTeams: 3 | 4;
  ownerControls?: boolean;
  addHref?: string;
  concludeHref?: string;
  notices?: ReactNode;
}) {
  const [view, setView] = useState<"hub" | "arrivals">("hub");
  const [gameMode, setGameMode] = useState(false);
  const [testing, setTesting] = useState(false);
  const operations = useCourtOperations(eventId, state, version);
  const current = operations.state;
  const present = current.arrivals.filter((person) => !person.departedAt);
  const waiting = current.started
    ? current.waiting.flatMap((index) => current.teams[index])
    : present.map((person) => person.key);
  const playing = current.started
    ? current.playing.reduce(
        (count, index) => count + current.teams[index].length,
        0,
      )
    : 0;
  const historyHref = `/admin/volei/${eventId}/historico`;
  if (process.env.NODE_ENV === "development" && testing && CourtDemo)
    return <GameOverlay onExit={() => setTesting(false)}><CourtDemo onExit={() => setTesting(false)} /></GameOverlay>;
  if (gameMode)
    return (
      <GameOverlay busy={operations.pending} onExit={() => setGameMode(false)}>
        <CourtGameMode
          eventId={eventId}
          roster={roster}
          waitingRoster={waitingRoster}
          operations={operations}
          closed={closed}
          ownerControls={ownerControls}
          onExit={() => setGameMode(false)}
          onTest={process.env.NODE_ENV === "development" ? () => setTesting(true) : undefined}
        />
      </GameOverlay>
    );
  return (
    <div className={styles.board} data-court-operations aria-busy={operations.pending}>
      {view === "hub" ? (
        <>
          <VolleyPageHeader
            density="directory"
            eyebrow="Vôlei · Gestão da quadra"
            title={date}
            description="Chegadas, times e controle do jogo."
          />
          <div className={styles.secondary}>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/admin/volei/${eventId}`}>
                <ArrowLeft aria-hidden="true" />
                Voltar ao jogo
              </Link>
            </Button>
            {addHref && (
              <Button asChild variant="outline" size="sm">
                <Link href={addHref}>
                  <Plus aria-hidden="true" />
                  Adicionar participante
                </Link>
              </Button>
            )}
          </div>
          <VolleyMetrics density="compact">
            <VolleyMetric
              density="compact"
              icon={<Users />}
              label="No local"
              value={present.length}
            />
            <VolleyMetric
              density="compact"
              icon={<Circle />}
              tone="green"
              label="Na quadra"
              value={playing}
            />
            <VolleyMetric
              density="compact"
              icon={<Hourglass />}
              tone="amber"
              label={
                current.started ? "Aguardando rodízio" : "Aguardando sorteio"
              }
              value={waiting.length}
            />
            <VolleyMetric
              density="compact"
              icon={<LogOut />}
              label="Já saíram"
              value={
                current.arrivals.filter((person) => person.departedAt).length
              }
            />
          </VolleyMetrics>
          <VolleyCard
            as="section"
            className={styles.hubActions}
            aria-label="Ações de gestão da quadra"
          >
            <Button variant="outline" onClick={() => setView("arrivals")}>
              <Users aria-hidden="true" />
              <span>Registrar chegadas</span>
              <ChevronRight aria-hidden="true" />
            </Button>
            <Button onClick={() => setGameMode(true)}>
              <Play aria-hidden="true" />
              <span>Abrir modo jogo</span>
              <ChevronRight aria-hidden="true" />
            </Button>
            {process.env.NODE_ENV === "development" && <Button variant="outline" onClick={() => setTesting(true)}>
              <FlaskConical aria-hidden="true" /><span>Abrir modo de teste</span><ChevronRight aria-hidden="true" />
            </Button>}
            <CourtShuffle
              state={current}
              pending={operations.pending}
              closed={closed}
              act={operations.act}
              navigation
              feedback={operations.feedback}
            />
            <Button asChild variant="outline">
              <Link href={historyHref}>
                <History aria-hidden="true" />
                <span>Histórico das partidas</span>
                <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          </VolleyCard>
        </>
      ) : (
        <>
          <header className={styles.callHeader}>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Voltar à gestão da quadra"
              disabled={operations.pending}
              onClick={() => setView("hub")}
            >
              <ArrowLeft aria-hidden="true" />
            </Button>
            <div>
              <h1>Registrar chegadas</h1>
              <p>
                {roster.length + waitingRoster.length} participantes ·{" "}
                {present.length} no local
              </p>
            </div>
          </header>
          {concludeHref && (
            <Button asChild variant="outline">
              <Link href={concludeHref}>
                <ClipboardCheck aria-hidden="true" />
                Conferir e concluir a chamada
              </Link>
            </Button>
          )}
        </>
      )}
      {operations.feedback}
      <CourtPlayingTime state={current} roster={roster} />
      {operations.message && (
        <p role="status" className={styles.operationMessage}>
          {operations.message}
        </p>
      )}
      {closed && (
        <p className={styles.hint}>
          Somente consulta. As alterações ficam disponíveis no dia do jogo, até
          concluir a chamada.
        </p>
      )}
      {view === "arrivals" ? (
        <CourtParticipants
          roster={roster}
          waitingRoster={waitingRoster}
          operations={operations}
          closed={closed}
          ownerControls={ownerControls}
        />
      ) : (
        <>
          {current.started && (
            <details className={styles.secondarySection}>
              <summary>Times em quadra e fila de rodízio</summary>
              <CourtTeams
                state={current}
                roster={roster}
                pending={operations.pending}
                closed={closed}
                act={operations.act}
              />
            </details>
          )}
          <details className={styles.secondarySection}>
            <summary>Mais opções do jogo</summary>
            <div className={styles.secondary}>
              <CourtTeamTools
                eventId={eventId}
                maxTeams={maxTeams}
                state={current}
                roster={roster}
                pending={operations.pending}
                closed={closed}
                act={operations.act}
                ownerControls={ownerControls}
                feedback={operations.feedback}
              />
              {ownerControls && (
                <Button asChild variant="outline">
                  <Link
                    href={`/admin/volei/avisos?jogo=${eventId}#conferencia`}
                  >
                    <ShieldCheck aria-hidden="true" />
                    Conferir responsáveis e declarações deste jogo
                  </Link>
                </Button>
              )}
              {concludeHref && (
                <Button asChild variant="outline">
                  <Link href={concludeHref}>
                    <ClipboardCheck aria-hidden="true" />
                    Conferir e concluir a chamada
                  </Link>
                </Button>
              )}
            </div>
            <p className={styles.hint}>
              {maxTeams} times · até {maxTeams * 6} confirmados. Apenas quem
              chegou participa do sorteio. O vencedor permanece e a fila segue o
              rodízio atual.
            </p>
            {/* Keep the server-rendered slot keyed among the local children. */}
            <Fragment key="court-notices">{notices}</Fragment>
          </details>
        </>
      )}
    </div>
  );
}
