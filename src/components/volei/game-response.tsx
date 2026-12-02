"use client";
import { personInitials } from "@/lib/volei/person-name";
import { guestStandbyNotice } from "@/lib/volei/guest-policy";
import { VolleyCard, VolleySectionHeader } from "@/components/volei/page-frame";

import { MemberAccessForm } from "./member-access-form";
import { MembershipNotice } from "./membership-notice";
import { ParticipationReview } from "./participation-review";
import type { ParticipationProfile } from "@/lib/volei/students";
import type { AdmissionWindow } from "@/lib/volei/admission";
import { Fragment, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  manageGame,
} from "@/app/volei/jogo/[id]/actions";
import { attendanceLabels, displayPhone } from "@/lib/volei/phone";
import type { AttendanceStatus } from "@/lib/volei/domain";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { VolleyIcon } from "./volley-icon";
import { PhoneField } from "./phone-input";
import { useCopy, useRun } from "./use-run";
import { QueuePosition } from "./queue-position";
import { useGuestMemberCheck } from "./guest-member-check";
export type MyGame = {
  name: string;
  phone: string;
  blocked: boolean;
  active: boolean;
  membershipStatus: "approved" | "pending" | "rejected";
  profile: ParticipationProfile;
  canReport?: boolean;
  status?: AttendanceStatus;
  queuePosition?: number | null;
  guest?: { name: string; status: AttendanceStatus; profileToken?: string; queuePosition?: number | null };
};
export function GameResponse({
  eventId,
  open,
  mine,
  free,
  finished = false,
  admission,
  eventDate,
  noticeIssue,
  allowGuests = true,
  tools,
}: {
  eventId: string;
  open: boolean;
  mine: MyGame | null;
  free: number;
  finished?: boolean;
  admission: AdmissionWindow;
  eventDate: string;
  noticeIssue?: string | null;
  allowGuests?: boolean;
  tools?: ReactNode;
}) {
  const [profileSaved, setProfileSaved] = useState(false);
  const [guest, setGuest] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const { copy, copied } = useCopy();
  const { run: execute, pending, success, feedback } = useRun({ revalidated: true, successMessage: "" });
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const participating =
    mine?.status === "confirmado" || mine?.status === "espera";
  const approved = mine?.membershipStatus === "approved";
  const canJoin = open && admission.open && approved && mine?.active && !mine.blocked && !noticeIssue;
  const activeGuest =
    mine?.guest &&
    (mine.guest.status === "confirmado" || mine.guest.status === "espera");
  const guestMember = useGuestMemberCheck(guest,allowGuests && !!participating && !!approved && !activeGuest && !finished);
  function run(action: () => Promise<{ error: string }>, success: string) {
    execute(action, () => dialog.current?.close(), "Atualizando sua participação…", success);
  }
  return (
    <VolleyCard as="section" className="game-signup" id="minha-presenca">
      <VolleySectionHeader eyebrow="SUA PARTICIPAÇÃO" title={participating ? "Você está na lista!" : "Entre com seu celular"} icon={<VolleyIcon name={participating ? "check" : "phone"} />} />
      {mine ? (
        <>
          <div className="game-identity">
            <span className="game-avatar">
              {personInitials(mine.name)}
            </span>
            <div>
              <strong>{mine.name}</strong>
              <span>
                <VolleyIcon name="phone" />
                {displayPhone(mine.phone)}
              </span>
            </div>
            <span className="game-device-badge">
              <VolleyIcon name="shield" />
              Seu acesso
            </span>
          </div>
          <Button asChild variant="outline">
            <Link href="/volei/meu-cadastro">
              Meu cadastro · foto e nascimento
            </Link>
          </Button>
          {mine.canReport && (
            <Button asChild variant="ghost">
              <Link href="/volei/relatar">
                Relatar uma situação ao responsável
              </Link>
            </Button>
          )}
          {!approved ? (
            <MembershipNotice status={mine.membershipStatus} />
          ) : (
            <>
              <div
                className={`game-personal-status ${mine.status === "espera" ? "is-waiting" : ""}`}
              >
                <span className="game-status-dot" />
                <div>
                  <strong>
                    {mine.status
                      ? attendanceLabels[mine.status]
                      : "Pronto para o próximo jogo"}
                  </strong>
                  <p>
                    {mine.status === "confirmado"
                      ? "Sua vaga está garantida. Seu nome está na lista da portaria."
                      : mine.status === "espera"
                        ? "Acompanhe sua posição abaixo. A promoção depende das vagas e das regras da fila."
                        : "Confirme abaixo para participar deste encontro."}
                  </p>
                </div>
              </div>
              {mine.status === "espera" && <QueuePosition position={mine.queuePosition} />}
              <Fragment key="own-event-tools">{tools}</Fragment>
              {(!mine.active || mine.blocked) && (
                <p className="game-notice is-warning">
                  Seu cadastro está indisponível para novas inscrições. Fale com
                  o responsável.
                </p>
              )}
              {!participating && admission.state !== "open" && <p role="status" className="game-notice">{admission.message}</p>}
              {profileSaved && <p role="status" className="volley-muted">Dados do cadastro atualizados.</p>}
              {!participating && noticeIssue && <p role="status" className="game-notice is-warning">Confira as orientações da organização antes de confirmar. <Link className="underline" href="/volei/avisos">Abrir Central de avisos</Link></p>}
              {!mine.profile.reviewed ? <ParticipationReview eventId={eventId} eventDate={eventDate} profile={mine.profile} participating={participating} waiting={mine.status === "espera"} onSaved={() => setProfileSaved(true)} disabled={pending || !open || finished || !mine.active || mine.blocked} /> : !participating && (
                <form
                  className="game-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    run(
                      () => manageGame({
                        eventId,
                        action: "join",
                      }),
                      "Participação registrada.",
                    );
                  }}
                >
                  <Button type="submit" className="game-primary" disabled={pending || !canJoin}>
                    <VolleyIcon name="check" />
                    {admission.state === "scheduled" ? "Aguardando abertura das inscrições" : free ? "Confirmar minha presença" : "Entrar na lista de espera"}
                  </Button>
                </form>
              )}
              {participating && (
                <>
                  <div className="game-divider" />
                  <div className="game-guest-heading">
                    <h3>Seu convidado</h3>
                    <span>1 por membro</span>
                  </div>
                  {!allowGuests && <p className="game-notice" role="status">Este encontro não autoriza novos convites nem liberações de convidados. Consulte a organização sobre inscrições já registradas.</p>}
                  {activeGuest ? (
                    <div className="game-guest-entry">
                      <div>
                        <strong>{mine.guest!.name}</strong>
                        <span>
                          {mine.guest!.status === "confirmado"
                            ? "Liberado pelo administrador para jogar"
                            : allowGuests ? "Consta na portaria · aguarda saída de membro e liberação para jogar" : "Inscrição preservada · convidados desativados neste encontro"}
                        </span>
                        {mine.guest!.status === "espera" && <QueuePosition position={mine.guest!.queuePosition} guest />}
                      </div>
                      <Button
                        variant="ghost"
                        disabled={pending || finished}
                        onClick={() =>
                          run(
                            () =>
                              manageGame({ eventId, action: "guest_cancel" }),
                            "Convidado cancelado.",
                          )
                        }
                      >
                        Remover
                      </Button>
                      {mine.guest!.profileToken && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            copy(
                              new URL(
                                `/volei/convidado/${mine.guest!.profileToken}`,
                                window.location.origin,
                              ).href,
                            )
                          }
                        >
                          {copied
                            ? "Link copiado!"
                            : "Copiar link do convidado"}
                        </Button>
                      )}
                    </div>
                  ) : allowGuests ? (
                    <form
                      className="game-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (guestMember.duplicate) return;
                        run(
                          () =>
                            manageGame({
                              eventId,
                              action: "guest_join",
                              guest,
                              guestPhone,
                            }),
                          "Convidado incluído na espera.",
                        );
                      }}
                    >
                      <div className="game-notice is-warning">
                        <VolleyIcon name="users" />
                        <p>
                          {guestStandbyNotice}
                        </p>
                      </div>
                      <label>
                        Nome do convidado
                        <Input
                          value={guest}
                          onChange={(e) => setGuest(e.target.value)}
                          required
                          minLength={2}
                          maxLength={100}
                          placeholder="Nome e sobrenome"
                        />
                      </label>
                      <div>
                        {guestMember.notice}
                        <PhoneField label="Telefone do convidado"
                          value={guestPhone}
                          onChange={setGuestPhone}
                          required
                        />
                        <small>
                          Identifica o convidado e fica privado. Após incluir,
                          envie o link para ele completar o cadastro.
                        </small>
                      </div>
                      <Button
                        type="submit"
                        variant="outline"
                        disabled={pending || !canJoin || guestMember.duplicate}
                      >
                        Solicitar vaga para convidado
                      </Button>
                    </form>
                  ) : null}
                </>
              )}
              {participating && (
                <Button
                  variant="outline" className="volley-cancel-participation"
                  disabled={pending || finished}
                  onClick={() => dialog.current?.showModal()}
                >
                  Não vou mais · cancelar participação
                </Button>
              )}
            </>
          )}
        </>
      ) : <MemberAccessForm eventId={eventId} eventDate={eventDate} />}
      {!open && (
        <p className="game-notice">
          Novas confirmações encerradas.{" "}
          {finished
            ? "Chamada concluída; correções com o responsável."
            : "Cancelamentos seguem disponíveis."}
        </p>
      )}
      {mine && feedback}
      {success && <p role="status" className="game-feedback">{success}</p>}
      {participating && <dialog
        ref={dialog}
        className="game-dialog"
        aria-labelledby={`${id}-cancel`}
      >
        <h2 id={`${id}-cancel`}>Liberar sua vaga?</h2>
        <p>
          Sua participação
          {activeGuest
            ? " e a do seu convidado serão canceladas"
            : " será cancelada"}
          . A vaga ficará disponível para os próximos da fila.
        </p>
        <div className="game-dialog-actions">
          <Button
            autoFocus
            variant="outline"
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            Voltar
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            loadingText="Liberando vaga…"
            onClick={() =>
              run(
                () => manageGame({ eventId, action: "cancel" }),
                "Vaga liberada. Obrigado por avisar.",
              )
            }
          >
            Sim, não vou
          </Button>
        </div>
        {feedback}
      </dialog>}
    </VolleyCard>
  );
}
