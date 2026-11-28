"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import type { buildGateList } from "@/lib/volei/gate-list";
import { VolleyCard, VolleyPageHeader } from "./page-frame";
import { GateListTables } from "./gate-list-tables";

export function PrintGateList({
  rows,
  waitingRows,
  backHref,
  header,
  notices,
  issuedAt,
}: {
  rows: ReturnType<typeof buildGateList>;
  waitingRows: ReturnType<typeof buildGateList>;
  backHref: string;
  header: ReactNode;
  notices: ReactNode;
  issuedAt: string;
}) {
  const [includeWaiting, setIncludeWaiting] = useState(false);
  return (
    <div className="gate-page">
      <div className="gate-actions">
        <VolleyPageHeader
          eyebrow="CONTROLE DE ACESSO"
          title="Lista da portaria"
          description="Membros confirmados e convidados inscritos. Os convidados aguardam liberação para jogar após a saída de membros."
          actions={
            <>
              <Button asChild variant="outline">
                <Link href={backHref}>← Voltar ao jogo</Link>
              </Button>
              <Button type="button" onClick={() => window.print()}>
                <Printer aria-hidden="true" /> Imprimir lista da portaria
              </Button>
            </>
          }
        />
      </div>
      <VolleyCard
        as="section"
        className="gate-print-options volley-form"
        aria-label="Opções de impressão"
      >
        <label className="vl-check">
          <Checkbox
            checked={includeWaiting}
            disabled={!waitingRows.length}
            onCheckedChange={(checked) => setIncludeWaiting(checked === true)}
          />
          <span>
            Incluir lista de espera na impressão ({waitingRows.length})
          </span>
        </label>
        <p className="volley-muted">
          {waitingRows.length
            ? "A prévia abaixo acompanha sua escolha. A espera aparece em seção separada, sem vaga confirmada."
            : "Não há membros na lista de espera deste encontro."}
        </p>
      </VolleyCard>
      <VolleyCard as="section" className="gate-sheet" data-variant="print">
        <Fragment key="gate-header">{header}</Fragment>
        <GateListTables
          rows={rows}
          waitingRows={includeWaiting ? waitingRows : []}
        />
        <Fragment key="gate-notices">{notices}</Fragment>
        {!rows.length && (
          <p>Nenhum membro confirmado ou convidado inscrito para este dia.</p>
        )}
        <footer>
          <strong>Total na lista da portaria: {rows.length} pessoas</strong>
          {includeWaiting && (
            <p>
              Lista de espera: {waitingRows.length} pessoas, sem vaga
              confirmada.
            </p>
          )}
          <p>
            Conferir o nome completo e a situação antes de autorizar a entrada.{" "}
            {includeWaiting
              ? "Membros na espera constam em seção separada e aguardam liberação para jogar. Reservas não confirmadas não constam nesta relação."
              : "Membros na espera ou com reserva não confirmada não constam nesta relação."}{" "}
            Convidados constam separados e não têm vaga garantida no jogo.
          </p>
          <p>
            Responsável pela conferência: ____________________________________
          </p>
          <small>
            Emitida em {issuedAt}. Consulte a organização em caso de atualização
            da lista.
          </small>
        </footer>
      </VolleyCard>
    </div>
  );
}
