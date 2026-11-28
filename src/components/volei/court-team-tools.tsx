"use client";
import { useState, type ReactNode } from "react";
import { ArrowLeftRight, Shuffle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { VolleyConfirmation, VolleyModal } from "./modal";
import { setCourtCapacity } from "@/app/admin/volei-court-actions";
import type {
  CourtAction,
  CourtRosterPerson,
  CourtState,
} from "@/lib/volei/court";
import { useRun } from "./use-run";

export function CourtShuffle({
  state,
  pending,
  closed,
  act,
  navigation = false,
  feedback,
}: {
  state: CourtState;
  pending: boolean;
  closed: boolean;
  act: (action: CourtAction, onSuccess?: () => void) => void;
  navigation?: boolean;
  feedback?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const present = state.arrivals.filter(
    (arrival) => !arrival.departedAt,
  ).length;
  const button = (
    <Button
      variant="outline"
      disabled={pending || closed || present < 2}
      onClick={!state.started ? () => act({ type: "shuffle" }) : undefined}
    >
      <Shuffle aria-hidden="true" />
      {state.started
        ? "Refazer times"
        : navigation
          ? "Sortear times"
          : "Sortear times equilibrados"}
    </Button>
  );
  if (!state.started) return button;
  return (
    <VolleyConfirmation
      open={open}
      onOpenChange={setOpen}
      busy={pending}
      title="Sortear novamente os presentes?"
      description="Os times atuais serão refeitos usando os níveis e quem está no local. Chegadas, saídas e partidas registradas serão mantidas."
      trigger={button}
      confirmLabel="Refazer times"
      onConfirm={() => act({ type: "shuffle" }, () => setOpen(false))}
    >
      {feedback}
    </VolleyConfirmation>
  );
}

export function CourtTeamTools({
  eventId,
  maxTeams,
  state,
  roster,
  pending,
  closed,
  act,
  ownerControls,
  feedback,
}: {
  eventId: string;
  maxTeams: 3 | 4;
  state: CourtState;
  roster: CourtRosterPerson[];
  pending: boolean;
  closed: boolean;
  ownerControls: boolean;
  act: (action: CourtAction, onSuccess?: () => void) => void;
  feedback?: ReactNode;
}) {
  const [capacity, setCapacity] = useState(false);
  const [swap, setSwap] = useState(false);
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const operation = useRun({ revalidated: true });
  const names = new Map(roster.map((person) => [person.key, person.name]));
  return (
    <>
      {state.started && (
        <VolleyModal
          open={swap}
          onOpenChange={setSwap}
          busy={pending}
          title="Ajustar os times manualmente"
          description="Troque dois jogadores mantendo as demais posições dos times."
          trigger={
            <Button variant="outline" disabled={closed || pending}>
              <ArrowLeftRight aria-hidden="true" />
              Trocar jogadores
            </Button>
          }
        >
          <form
            className="volley-form"
            onSubmit={(event) => {
              event.preventDefault();
              act({ type: "swap", first, second }, () => setSwap(false));
            }}
          >
            {(["Primeiro jogador", "Segundo jogador"] as const).map(
              (label, index) => (
                <label key={label}>
                  {label}
                  <NativeSelect
                    required
                    disabled={closed || pending}
                    value={index ? second : first}
                    onChange={(event) =>
                      index
                        ? setSecond(event.target.value)
                        : setFirst(event.target.value)
                    }
                  >
                    <option value="">Selecione</option>
                    {state.teams.flatMap((team, teamIndex) =>
                      team.map((key) => (
                        <option key={key} value={key}>
                          {names.get(key)} · Time{" "}
                          {String.fromCharCode(65 + teamIndex)}
                        </option>
                      )),
                    )}
                  </NativeSelect>
                </label>
              ),
            )}
            <Button
              type="submit"
              disabled={
                pending || closed || !first || !second || first === second
              }
            >
              Trocar jogadores
            </Button>
            {feedback}
          </form>
        </VolleyModal>
      )}
      {ownerControls && (
        <VolleyConfirmation
          open={capacity}
          onOpenChange={setCapacity}
          busy={operation.pending}
          title={
            maxTeams === 3
              ? "Liberar quatro times neste jogo?"
              : "Voltar para três times?"
          }
          description={
            maxTeams === 3
              ? "A capacidade passa de 18 para 24 participantes. As vagas adicionais seguem as regras de inscrição e a fila existente."
              : "A capacidade volta a 18 participantes. Confirmados não serão removidos automaticamente; a redução será recusada se ultrapassar esse limite."
          }
          trigger={
            <Button
              variant="outline"
              disabled={closed || pending || operation.pending}
            >
              <Users aria-hidden="true" />
              {maxTeams === 3 ? "Liberar 4º time" : "Voltar para 3 times"}
            </Button>
          }
          confirmLabel="Confirmar capacidade"
          onConfirm={() =>
            operation.run(
              () => setCourtCapacity(eventId, maxTeams === 3 ? 4 : 3),
              () => setCapacity(false),
            )
          }
        >
          {operation.feedback}
        </VolleyConfirmation>
      )}
    </>
  );
}
