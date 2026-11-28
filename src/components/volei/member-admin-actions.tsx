"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  updateMember,
  setBlocked,
  resetMemberDevice,
  deleteMember,
  reviewMembership,
} from "@/app/admin/volei-actions";
import type { VoleiMember } from "@/lib/volei/domain";
import { VolleyConfirmation } from "./modal";
import { useRun } from "./use-run";

function ConfirmMemberAction({
  label,
  title,
  description,
  confirmLabel,
  action,
  destructive = false,
  children,
  onSuccess,
}: {
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<{ error: string }>;
  destructive?: boolean;
  children?: ReactNode;
  onSuccess?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { run, pending, feedback } = useRun({ revalidated: true });
  return (
    <VolleyConfirmation
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button type="button" variant="outline">
          {label}
        </Button>
      }
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      busy={pending}
      destructive={destructive}
      onConfirm={() =>
        run(action, () => {
          setOpen(false);
          onSuccess?.();
        })
      }
    >
      {children}
      {feedback}
    </VolleyConfirmation>
  );
}

export function MemberApprovalActions({ member }: { member: VoleiMember }) {
  const { run, pending, feedback } = useRun({ revalidated: true });
  if (!["pending", "rejected"].includes(member.membership_status ?? "approved"))
    return null;
  return (
    <div className="volley-form">
      <p className="game-notice">
        {member.membership_status === "pending"
          ? "Este cadastro aguarda sua aprovação para participar do grupo."
          : "Este cadastro não foi aprovado. Você pode revisar a decisão."}
      </p>
      <div className="vl-actions">
        <Button
          type="button"
          loading={pending}
          onClick={() => run(() => reviewMembership(member.id, "approved"))}
        >
          Aprovar entrada no grupo
        </Button>
        <ConfirmMemberAction
          label="Não aprovar"
          title="Não aprovar cadastro?"
          description={`O cadastro de ${member.name} será marcado como não aprovado.`}
          confirmLabel="Confirmar recusa"
          destructive
          action={() => reviewMembership(member.id, "rejected")}
        />
      </div>
      {feedback}
    </div>
  );
}

export function MemberAdminActions({ member }: { member: VoleiMember }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  return (
    <div className="member-admin-actions">
      <div>
        <div>
          <strong>Situação do cadastro</strong>
          <p>
            {member.is_active
              ? "Membro ativo no grupo."
              : "Cadastro inativo no grupo."}
          </p>
        </div>
        <ConfirmMemberAction
          label={member.is_active ? "Desativar" : "Reativar"}
          title={member.is_active ? "Desativar membro?" : "Reativar membro?"}
          description={`${member.name} será marcado como ${member.is_active ? "inativo" : "ativo"}. Essa situação pode ser alterada novamente nesta tela.`}
          confirmLabel={
            member.is_active ? "Confirmar desativação" : "Confirmar reativação"
          }
          action={() =>
            updateMember(member.id, {
              name: member.name,
              is_active: !member.is_active,
            })
          }
        />
      </div>
      <div>
        <div>
          <strong>Bloqueio de participação</strong>
          <p>
            {member.blocked
              ? member.blocked_reason || "Participação bloqueada."
              : "Bloqueie novas inscrições quando necessário."}
          </p>
        </div>
        <ConfirmMemberAction
          label={member.blocked ? "Desbloquear" : "Bloquear"}
          title={
            member.blocked
              ? "Desbloquear participação?"
              : "Bloquear participação?"
          }
          description={
            member.blocked
              ? `Confirme a liberação da participação de ${member.name}.`
              : `Informe o motivo do bloqueio de ${member.name}. O motivo fica registrado no cadastro administrativo.`
          }
          confirmLabel={
            member.blocked ? "Confirmar desbloqueio" : "Confirmar bloqueio"
          }
          destructive={!member.blocked}
          action={() => setBlocked(member.id, !member.blocked, reason)}
          onSuccess={() => setReason("")}
        >
          {!member.blocked && (
            <label>
              Motivo do bloqueio
              <Input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                maxLength={200}
              />
            </label>
          )}
        </ConfirmMemberAction>
      </div>
      <div>
        <div>
          <strong>Acesso em outro aparelho</strong>
          <p>
            Confira a identidade do membro antes de liberar um novo navegador.
          </p>
        </div>
        <ConfirmMemberAction
          label="Liberar acesso em outro aparelho"
          title="Liberar novo acesso?"
          description={`O próximo acesso com o celular de ${member.name} poderá gerenciar sua inscrição. Confirme a identidade antes de continuar.`}
          confirmLabel="Confirmar liberação de acesso"
          action={() => resetMemberDevice(member.id)}
        />
      </div>
      <div className="member-delete-action">
        <div>
          <strong>Excluir membro</strong>
          <p>
            Remove o cadastro e os registros vinculados. A exclusão é
            permanente.
          </p>
        </div>
        <ConfirmMemberAction
          label="Excluir membro"
          title="Excluir membro permanentemente?"
          description={`Você está excluindo ${member.name}. Esta ação remove o cadastro, os convidados e os registros vinculados e não pode ser desfeita.`}
          confirmLabel="Confirmar exclusão"
          destructive
          action={() => deleteMember(member.id)}
          onSuccess={() => router.replace("/admin/volei/membros")}
        />
      </div>
    </div>
  );
}
