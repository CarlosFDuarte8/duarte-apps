"use client";
import { DeferredQrCode } from "./deferred-qr-code";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { saveOwnEventResponse } from "@/app/volei/organization-actions";
import { useRun } from "./use-run";
import type { EventResponse } from "@/lib/volei/organization";
import styles from "./organization.module.css";

export function EventParticipationTools({
  eventId,
  response,
  reconfirmRequested,
  checkInCodeUrl,
  finished,
}: {
  eventId: string;
  response: EventResponse | null;
  reconfirmRequested: boolean;
  checkInCodeUrl: string | null;
  finished: boolean;
}) {
  const { run, pending, feedback } = useRun({
    revalidated: true,
    successMessage: "Informações da sua participação salvas.",
  });
  return (
    <section className={styles.stack} aria-label="Planejar minha participação">
      <h3>Planejar minha participação</h3>
      {reconfirmRequested && (
        <p role="status">
          {response?.reconfirmed_at
            ? "Você reconfirmou sua presença para hoje."
            : "A organização pediu uma reconfirmação para hoje. Sua vaga continua preservada."}
        </p>
      )}
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          const reconfirm =
            submitter instanceof HTMLButtonElement &&
            submitter.value === "reconfirm";
          // Read the native field at submission: Safari may commit a time edit on blur.
          const departure = String(form.get("departure") ?? "");
          run(() => saveOwnEventResponse({ eventId, departure, reconfirm }));
        }}
      >
        <label>
          Previsão de saída (opcional)
          <Input
            type="time"
            name="departure"
            defaultValue={response?.departure_time?.slice(0, 5) ?? ""}
            disabled={pending || finished}
          />
        </label>
        <p className="volley-muted">
          Se precisar sair antes, informe o horário. Apenas a organização pode
          consultar. Isso não libera sua vaga automaticamente.
        </p>
        <div className={styles.actions}>
          <Button
            type="submit"
            name="operation"
            value="departure"
            variant="outline"
            disabled={pending || finished}
          >
            Salvar previsão de saída
          </Button>
          {reconfirmRequested && !response?.reconfirmed_at && (
            <Button
              type="submit"
              name="operation"
              value="reconfirm"
              disabled={pending || finished}
            >
              Sim, vou jogar hoje
            </Button>
          )}
        </div>
        {feedback}
      </form>
      {checkInCodeUrl && !finished && (
        <DeferredQrCode
          src={checkInCodeUrl}
          alt="QR code para a organização conferir sua chegada neste encontro"
        />
      )}
    </section>
  );
}
