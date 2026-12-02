"use client";
import { createElement, useEffect, useState } from "react";
import { applyCourtAction, type CourtRosterPerson } from "@/lib/volei/court";
import { ActionFeedback } from "./action-feedback";
import {
  currentScoreDraft,
  draftCourtScores,
  editCourtScore,
  type CourtScoreDraft,
} from "@/lib/volei/court-score-draft";
import {
  manageCourt,
  registerCourtArrivals,
} from "@/app/admin/volei-court-actions";
import type {
  CourtState,
  CourtAction,
  CourtMutationResult,
} from "@/lib/volei/court";
import { useRun } from "./use-run";

export function useCourtOperations(
  eventId: string,
  state: CourtState,
  version: number,
  options?: { simulationRoster: CourtRosterPerson[] },
) {
  const operation = useRun({ revalidated: true, notify: false });
  const [saved, setSaved] = useState<{
    state: CourtState;
    version: number;
  } | null>(null);
  const [processing, setProcessing] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<CourtScoreDraft | null>(null);
  const [simulationError, setSimulationError] = useState("");
  const current = saved && saved.version > version ? saved : { state, version };
  const scoreDraft = currentScoreDraft(current.state, draft);
  const scores = scoreDraft
    ? draftCourtScores(scoreDraft)
    : (current.state.live?.scores ?? [0, 0, 0, 0]);
  const unsavedScore =
    !options && !!scoreDraft && JSON.stringify(scores) !== scoreDraft.base;
  useEffect(() => {
    if (!unsavedScore) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsavedScore]);
  function setScore(team: number, value: string) {
    if (operation.pending) return;
    setDraft((previous) =>
      editCourtScore(current.state, previous, team, value),
    );
  }
  function accept(result: CourtMutationResult) {
    if (result.state && result.version !== undefined)
      setSaved({ state: result.state, version: result.version });
  }
  function act(action: CourtAction, onSuccess?: () => void) {
    if (action.type === "point") {
      if (operation.pending) return;
      setDraft((previous) => {
        const active = currentScoreDraft(current.state, previous);
        const points = active
          ? draftCourtScores(active)
          : (current.state.live?.scores ?? [0, 0, 0, 0]);
        return editCourtScore(
          current.state,
          previous,
          action.team,
          String(
            Math.max(0, Math.min(999, points[action.team] + action.delta)),
          ),
        );
      });
      return;
    }
    const mutation =
      action.type === "winner" && scoreDraft ? { ...action, scores } : action;
    if (options) {
      // This branch never calls a server action, including on failure.
      if (process.env.NODE_ENV !== "development") return;
      setSimulationError("");
      try {
        const next = applyCourtAction(
          current.state,
          options.simulationRoster,
          mutation,
        );
        accept({ error: "", state: next, version: current.version + 1 });
        if (action.type === "winner" || action.type === "shuffle")
          setDraft(null);
        setMessage("Simulação atualizada. Nenhum dado real foi alterado.");
        onSuccess?.();
      } catch (error) {
        setSimulationError(
          error instanceof Error
            ? error.message
            : "Não foi possível simular esta ação.",
        );
      }
      return;
    }
    operation.run(
      async () => {
        setProcessing("key" in action ? [action.key] : []);
        setMessage("");
        try {
          const result = await manageCourt({
            eventId,
            version: current.version,
            action: mutation,
          });
          accept(result);
          if (!result.error)
            setMessage(
              action.type === "arrive"
                ? "Chegada registrada."
                : action.type === "leave"
                  ? "Saída registrada. A presença foi mantida."
                  : "Quadra atualizada.",
            );
          return result;
        } finally {
          setProcessing([]);
        }
      },
      () => {
        if (action.type === "winner" || action.type === "shuffle")
          setDraft(null);
        onSuccess?.();
      },
      action.type === "shuffle"
        ? "Montando times equilibrados…"
        : "Atualizando a quadra…",
    );
  }
  function arrive(keys: string[], onCompleted: (keys: string[]) => void) {
    if (options) {
      if (process.env.NODE_ENV !== "development") return;
      let next = current.state;
      const completed: string[] = [];
      const errors: string[] = [];
      for (const key of new Set(keys)) {
        try {
          next = applyCourtAction(next, options.simulationRoster, {
            type: "arrive",
            key,
          });
          completed.push(key);
        } catch (error) {
          errors.push(
            error instanceof Error
              ? error.message
              : "Confira os participantes.",
          );
        }
      }
      accept({ error: "", state: next, version: current.version + 1 });
      setSimulationError(errors.join(" "));
      setMessage(
        `${completed.length} chegada(s) simulada(s). Nenhum dado real foi alterado.`,
      );
      onCompleted(completed);
      return;
    }
    operation.run(
      async () => {
        setProcessing(keys);
        setMessage("");
        try {
          const result = await registerCourtArrivals({
            eventId,
            version: current.version,
            keys,
          });
          accept(result);
          onCompleted(result.completed);
          setMessage(
            `${result.completed.length} ${result.completed.length === 1 ? "chegada registrada" : "chegadas registradas"}.${result.failed.length ? ` ${result.failed.length} pendente(s); mantenha a seleção para tentar novamente.` : ""}`,
          );
          return result;
        } finally {
          setProcessing([]);
        }
      },
      undefined,
      "Registrando chegadas selecionadas…",
    );
  }
  return {
    state: scoreDraft
      ? {
          ...current.state,
          live: {
            elapsedMs: 0,
            startedAt: null,
            ...current.state.live,
            scores,
          },
        }
      : current.state,
    scoreValues: scoreDraft?.values ?? scores.map(String),
    setScore,
    pending: operation.pending,
    feedback: options
      ? createElement(ActionFeedback, {
          error: simulationError,
          recovery: "none",
          pending: false,
          onRefresh: () => {},
        })
      : operation.error
        ? operation.feedback
        : null,
    processing,
    message: operation.pending ? "Atualizando a quadra…" : message,
    act,
    arrive,
  };
}
