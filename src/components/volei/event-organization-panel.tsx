"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { VolleyConfirmation } from "./modal";
import { useRun } from "./use-run";
import { requestReconfirmation } from "@/app/admin/volei-organization-actions";
import type { EventResponse } from "@/lib/volei/organization";
import styles from "./organization.module.css";

export function EventOrganizationPanel({
  eventId,
  requested,
  today,
  finished,
  people,
  responses,
}: {
  eventId: string;
  requested: boolean;
  today: boolean;
  finished: boolean;
  people: { id: string; name: string }[];
  responses: EventResponse[];
}) {
  const [confirm, setConfirm] = useState(false);
  const { run, pending, feedback } = useRun({
    revalidated: true,
    successMessage: "Reconfirmação disponível para os membros confirmados.",
  });
  const byId = new Map(responses.map((row) => [row.member_id, row]));
  const answered = people.filter(
    (person) => byId.get(person.id)?.reconfirmed_at,
  ).length;
  return (
    <VolleyCard as="section" className={styles.stack}>
      <VolleySectionHeader
        title="Planejamento do encontro"
        description="Informações privadas da organização. A previsão de saída não libera vaga e a reconfirmação não cancela inscrições."
      />
      <VolleyConfirmation
        open={confirm}
        onOpenChange={setConfirm}
        busy={pending}
        title="Solicitar reconfirmação de hoje?"
        description="Os membros confirmados verão o pedido na página do jogo. Nenhuma vaga será cancelada e não será enviada mensagem automática por WhatsApp. Compartilhe o link do jogo no grupo para avisar."
        trigger={
          <Button
            type="button"
            variant="outline"
            disabled={pending || !today || finished || requested}
          >
            {requested
              ? `Reconfirmação solicitada · ${answered}/${people.length} responderam`
              : "Solicitar reconfirmação de hoje"}
          </Button>
        }
        confirmLabel="Solicitar reconfirmação"
        onConfirm={() =>
          run(
            () => requestReconfirmation(eventId),
            () => setConfirm(false),
          )
        }
      />
      {!today && !requested && (
        <p className="volley-muted">
          A reconfirmação pode ser solicitada no dia do jogo.
        </p>
      )}
      {feedback}
      <details>
        <summary>
          Ver previsões de saída e respostas ({people.length} membros)
        </summary>
        <ul className={styles.rows}>
          {people.map((person) => {
            const response = byId.get(person.id);
            return (
              <li className={styles.row} key={person.id}>
                <strong>{person.name}</strong>
                <span>
                  {response?.departure_time
                    ? `Previsão de saída: ${response.departure_time.slice(0, 5)}`
                    : "Sem previsão de saída informada"}
                  {requested
                    ? response?.reconfirmed_at
                      ? " · Reconfirmou para hoje"
                      : " · Reconfirmação pendente"
                    : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </details>
      {!people.length && <p>Nenhum membro confirmado neste encontro.</p>}
    </VolleyCard>
  );
}
