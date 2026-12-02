"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { manageCourt } from "@/app/admin/volei-court-actions";
import { useRun } from "./use-run";

export function CheckInConfirmation({
  eventId,
  personKey,
  version,
  arrived,
  closed,
}: {
  eventId: string;
  personKey: string;
  version: number;
  arrived: boolean;
  closed: boolean;
}) {
  const [done, setDone] = useState(false);
  const { run, pending, feedback } = useRun({
    revalidated: true,
    successMessage: "Chegada registrada com sucesso.",
  });
  return (
    <>
      <p>
        Confira o nome e se a pessoa está presente antes de registrar a chegada.
      </p>
      {arrived || done ? (
        <p role="status">A chegada deste participante já foi registrada.</p>
      ) : (
        <Button
          type="button"
          disabled={pending || closed}
          loading={pending}
          loadingText="Registrando chegada…"
          onClick={() =>
            run(
              () =>
                manageCourt({
                  eventId,
                  version,
                  action: { type: "arrive", key: personKey },
                }),
              () => setDone(true),
            )
          }
        >
          Confirmar chegada deste participante
        </Button>
      )}
      {closed && (
        <p>
          Registro indisponível. As chegadas são permitidas no dia do jogo, até
          a conclusão da chamada.
        </p>
      )}
      {feedback}
    </>
  );
}
