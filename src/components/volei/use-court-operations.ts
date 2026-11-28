"use client";
import { useState } from "react";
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
) {
  const operation = useRun({ revalidated: true, notify: false });
  const [saved, setSaved] = useState<{
    state: CourtState;
    version: number;
  } | null>(null);
  const [processing, setProcessing] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const current = saved && saved.version > version ? saved : { state, version };
  function accept(result: CourtMutationResult) {
    if (result.state && result.version !== undefined)
      setSaved({ state: result.state, version: result.version });
  }
  function act(action: CourtAction, onSuccess?: () => void) {
    operation.run(
      async () => {
        setProcessing("key" in action ? [action.key] : []);
        setMessage("");
        try {
          const result = await manageCourt({
            eventId,
            version: current.version,
            action,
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
      onSuccess,
      action.type === "shuffle"
        ? "Montando times equilibrados…"
        : "Atualizando a quadra…",
    );
  }
  function arrive(keys: string[], onCompleted: (keys: string[]) => void) {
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
    state: current.state,
    pending: operation.pending,
    feedback: operation.error ? operation.feedback : null,
    processing,
    message: operation.pending ? "Atualizando a quadra…" : message,
    act,
    arrive,
  };
}
