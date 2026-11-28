"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { adjustPoints } from "@/app/admin/volei-actions";
import type { PointLogRow } from "@/lib/volei/repository";
import { VolleyModal } from "./modal";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { useRun } from "./use-run";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
export function MemberPoints({
  memberId,
  points,
  log,
}: {
  memberId: string;
  points: number;
  log: PointLogRow[];
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState("add");
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState("");
  const { run, pending, feedback } = useRun({ revalidated: true });
  return (
    <VolleyCard as="section" className="volley-form">
      <VolleySectionHeader
        title="Pontos manuais"
        description="Ajustes feitos pela organização, com o motivo e a data de cada registro."
        actions={
          <VolleyModal
            open={open}
            onOpenChange={setOpen}
            title="Ajustar pontos"
            description="Escolha a operação e registre o motivo. O ajuste aparecerá no histórico do membro."
            busy={pending}
            trigger={
              <Button type="button" variant="outline">
                Ajustar pontos
              </Button>
            }
          >
            <form
              className="volley-form"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () =>
                    adjustPoints(
                      memberId,
                      (direction === "add" ? 1 : -1) * quantity,
                      reason,
                    ),
                  () => {
                    setOpen(false);
                    setReason("");
                  },
                );
              }}
            >
              <label>
                Operação
                <NativeSelect
                  value={direction}
                  disabled={pending}
                  onChange={(event) => setDirection(event.target.value)}
                >
                  <option value="add">Adicionar pontos</option>
                  <option value="remove">Retirar pontos</option>
                </NativeSelect>
              </label>
              <label>
                Quantidade de pontos
                <Input
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  required
                  value={quantity}
                  disabled={pending}
                  onChange={(event) => setQuantity(Number(event.target.value))}
                />
              </label>
              <label>
                Motivo dos pontos
                <Input
                  required
                  maxLength={200}
                  value={reason}
                  disabled={pending}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {feedback}
              <Button
                type="submit"
                variant={direction === "remove" ? "destructive" : "default"}
                loading={pending}
              >
                {direction === "remove" ? "Retirar pontos" : "Adicionar pontos"}
              </Button>
            </form>
          </VolleyModal>
        }
      />
      <p className="member-points-total">
        <strong>{points}</strong> pontos manuais
      </p>
      {log.length ? (
        <ol className="member-point-history">
          {log.map((item) => (
            <li key={item.id}>
              <strong className={item.delta > 0 ? "vl-pos" : "vl-neg"}>
                {item.delta > 0 ? `+${item.delta}` : item.delta}
              </strong>
              <div>
                <p>{item.reason}</p>
                <time dateTime={item.created_at}>
                  {dateTime.format(new Date(item.created_at))}
                </time>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="volley-muted">Nenhum ajuste registrado.</p>
      )}
    </VolleyCard>
  );
}
