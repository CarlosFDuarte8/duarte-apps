"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { VoleiMember } from "@/lib/volei/domain";
import { VolleyModal } from "./modal";
import { VolleySectionHeader } from "./page-frame";
import { PersonAvatar } from "./person-avatar";
import { SkillLevelForm } from "./skill-level-form";

type Person = Pick<VoleiMember, "id" | "name" | "photo_url">;

export function PendingSkillLevels({ members }: { members: VoleiMember[] }) {
  const pending = members.filter(
    (member) =>
      !member.skill_level &&
      member.is_active &&
      !member.blocked &&
      (member.membership_status ?? "approved") === "approved",
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<Person[]>([]);
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, number | null>>({});
  const [saved, setSaved] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const current = queue[index];
  const savedCount = Object.keys(saved).length;
  const remaining = queue.length - savedCount;

  function changeOpen(value: boolean) {
    if (value) {
      // Freeze this session's order: saving revalidates the list and removes
      // members from the pending filter, but must never skip the next person.
      setQueue(
        pending.map(({ id, name, photo_url }) => ({ id, name, photo_url })),
      );
      setIndex(0);
      setDrafts({});
      setSaved({});
      setFinished(false);
      setBusy(false);
    }
    setOpen(value);
  }

  return (
    <VolleyModal
      open={open}
      onOpenChange={changeOpen}
      busy={busy}
      title="Avaliar pendentes"
      description="Membros ativos e aprovados, sem avaliação, da lista filtrada. A avaliação é privada e ajuda a equilibrar os times."
      trigger={
        <Button
          type="button"
          variant="outline"
          disabled={!pending.length && !open}
        >
          <ListChecks aria-hidden="true" />
          Avaliar pendentes ({pending.length})
        </Button>
      }
    >
      <div className="volley-form">
        {finished ? (
          <>
            <VolleySectionHeader
              title={remaining ? "Etapa concluída" : "Avaliações concluídas"}
            />
            <p role="status">
              {savedCount} de {queue.length} membros avaliados nesta sessão.
              {remaining > 0 &&
                ` ${remaining} ${remaining === 1 ? "membro continua pendente" : "membros continuam pendentes"}.`}
            </p>
            <div className="vl-actions">
              {remaining > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIndex(
                      queue.findIndex(
                        (person) => saved[person.id] === undefined,
                      ),
                    );
                    setFinished(false);
                  }}
                >
                  Revisar pendentes
                </Button>
              )}
              <Button type="button" onClick={() => changeOpen(false)}>
                Fechar
              </Button>
            </div>
          </>
        ) : current ? (
          <>
            <p role="status" aria-live="polite">
              Membro {index + 1} de {queue.length} · {savedCount}{" "}
              {savedCount === 1 ? "avaliado" : "avaliados"}
            </p>
            <VolleySectionHeader
              title={current.name}
              icon={
                <PersonAvatar
                  name={current.name}
                  photoUrl={current.photo_url}
                />
              }
            />
            <SkillLevelForm
              key={current.id}
              id={current.id}
              level={drafts[current.id] ?? saved[current.id] ?? null}
              embedded
              requireLevel
              autoFocus
              submitLabel={
                index === queue.length - 1 ||
                (remaining === 1 && saved[current.id] === undefined)
                  ? "Salvar e concluir"
                  : "Salvar e próximo"
              }
              onPendingChange={setBusy}
              onDraftChange={(level) =>
                setDrafts((values) => ({ ...values, [current.id]: level }))
              }
              onSaved={(level) => {
                setBusy(false);
                if (level === null) return;
                setSaved((values) => ({ ...values, [current.id]: level }));
                if (
                  index === queue.length - 1 ||
                  savedCount + (saved[current.id] === undefined ? 1 : 0) ===
                    queue.length
                )
                  setFinished(true);
                else setIndex(index + 1);
              }}
            />
            <div className="vl-actions" aria-label="Navegar entre avaliações">
              <Button
                type="button"
                variant="outline"
                disabled={busy || index === 0}
                onClick={() => setIndex(index - 1)}
              >
                <ArrowLeft aria-hidden="true" />
                Anterior
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy || index === queue.length - 1}
                onClick={() => setIndex(index + 1)}
              >
                Próximo
                <ArrowRight aria-hidden="true" />
              </Button>
            </div>
            <p className="volley-muted">
              Anterior e Próximo navegam sem salvar. As escolhas ficam guardadas
              enquanto esta janela estiver aberta. Use Salvar para registrar
              cada nível.
            </p>
          </>
        ) : (
          <p>Nenhum membro pendente nesta lista.</p>
        )}
      </div>
    </VolleyModal>
  );
}
