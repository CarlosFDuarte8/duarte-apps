"use client";

import { useState, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { MemberStudent } from "./member-student";
import { MemberPreferences } from "./member-preferences";
import { MemberContactForm } from "./member-contact-form";
import {
  MemberAdminActions,
  MemberApprovalActions,
} from "./member-admin-actions";
import { MemberPoints } from "./member-points";
import { ProfileForm } from "./profile-form";
import { SkillLevelForm } from "./skill-level-form";
import { GuardianReviewForm } from "./guardian-review-form";
import { PersonAvatar } from "./person-avatar";
import { saveAdminMemberProfile } from "@/app/admin/volei-profile-actions";
import { displayPhone } from "@/lib/volei/phone";
import { today, type VoleiMember } from "@/lib/volei/domain";
import { ageLabel, ageOn } from "@/lib/volei/profile";
import type { GuardianReview } from "@/lib/volei/notices";
import type { PointLogRow } from "@/lib/volei/repository";
import "./management.css";
import "./members.css";
import "./volei.css";
import "./member-editor.css";

export function MemberEditor({
  member,
  log,
  guests,
  guestCount = 0,
  guardianReview,
  guestHistory,
}: {
  member: VoleiMember;
  log: PointLogRow[];
  guests?: ReactNode;
  guestCount?: number;
  guardianReview?: GuardianReview;
  guestHistory?: ReactNode;
}) {
  const [tab, setTab] = useState("registration");
  const minor = (ageOn(member.birth_date) ?? 18) < 18;
  return (
    <div className="member-editor">
      <VolleyCard
        as="section"
        className="volley-form"
        aria-label="Resumo do membro"
      >
        <div className="member-editor-summary">
          <PersonAvatar name={member.name} photoUrl={member.photo_url} />
          <div>
            <h2>{member.name}</h2>
            <p>
              {ageLabel(member.birth_date)} ·{" "}
              {member.phone
                ? displayPhone(member.phone)
                : "Telefone não informado"}
            </p>
            <div className="member-editor-badges">
              <Badge variant="outline">
                {member.membership_status === "pending"
                  ? "Aprovação pendente"
                  : member.membership_status === "rejected"
                    ? "Cadastro não aprovado"
                    : member.is_active
                      ? "Ativo"
                      : "Inativo"}
              </Badge>
              {member.is_core && (
                <Badge variant="secondary">Grupo principal</Badge>
              )}
              {member.blocked && <Badge variant="destructive">Bloqueado</Badge>}
            </div>
          </div>
          <div className="member-editor-points">
            <strong>{member.points}</strong>
            <span>pontos manuais</span>
          </div>
        </div>
        {member.blocked && (
          <p className="game-notice is-warning">
            Motivo do bloqueio: {member.blocked_reason}
          </p>
        )}
        <MemberApprovalActions member={member} />
      </VolleyCard>
      <Tabs.Root value={tab} onValueChange={setTab} className="volley-tabs">
        <Tabs.List
          aria-label="Seções do cadastro do membro"
          className="volley-tabs-list"
        >
          <Tabs.Trigger value="registration" asChild>
            <Button type="button" variant="ghost">
              Cadastro
            </Button>
          </Tabs.Trigger>
          <Tabs.Trigger value="participation" asChild>
            <Button type="button" variant="ghost">
              Participação
            </Button>
          </Tabs.Trigger>
          <Tabs.Trigger value="history" asChild>
            <Button type="button" variant="ghost">
              Histórico
            </Button>
          </Tabs.Trigger>
        </Tabs.List>
        <p className="member-editor-save-hint">
          Cada seção tem seu próprio botão de salvar. Você pode alternar as abas
          mantendo os dados que está preenchendo.
        </p>
        <Tabs.Content
          value="registration"
          forceMount
          hidden={tab !== "registration"}
          className="volley-tab-content"
        >
          <div className="member-editor-columns">
            <div className="volley-form">
              <VolleyCard as="section" className="volley-form">
                <VolleySectionHeader
                  title="Contato do membro"
                  description="Nome e celular utilizados na identificação do cadastro."
                />
                <MemberContactForm member={member} />
              </VolleyCard>
              {minor && (
                <VolleyCard as="section" className="volley-form">
                  <VolleySectionHeader
                    title="Responsável e declaração"
                    description="Conferência privada. A exigência para novas inscrições é definida na Central de avisos."
                  />
                  <GuardianReviewForm
                    key={`${member.id}:${member.birth_date}`}
                    memberId={member.id}
                    initial={guardianReview}
                  />
                </VolleyCard>
              )}
              <VolleyCard as="section" className="volley-form">
                <VolleySectionHeader
                  title="Administração do cadastro"
                  description="Controle a situação e o acesso do membro."
                />
                <MemberAdminActions member={member} />
              </VolleyCard>
            </div>
            <VolleyCard as="section" className="volley-form">
              <VolleySectionHeader
                title="Foto, nascimento e emergência"
                description="Dados privados para identificação e contato quando necessário."
              />
              <ProfileForm
                birthRequired
                emergency={member}
                name={member.name}
                birthDate={member.birth_date}
                photoUrl={member.photo_url}
                maxDate={today()}
                save={saveAdminMemberProfile.bind(null, member.id)}
              />
            </VolleyCard>
          </div>
        </Tabs.Content>
        <Tabs.Content
          value="participation"
          forceMount
          hidden={tab !== "participation"}
          className="volley-tab-content"
        >
          <div className="member-editor-columns">
            <div className="volley-form">
              <VolleyCard as="section" className="volley-form">
                <VolleySectionHeader
                  title="Aluno e turma"
                  description="Confira os dias e o horário de aula antes de validar a turma."
                />
                <MemberStudent
                  key={`${member.id}:${JSON.stringify(member.student_weekdays)}:${JSON.stringify(member.requested_student_weekdays)}:${member.student_class_time}:${member.requested_student_class_time}`}
                  member={member}
                  embedded
                />
              </VolleyCard>
              <VolleyCard as="section" className="volley-form">
                <VolleySectionHeader title="Nível para equilibrar os times" />
                <SkillLevelForm
                  id={member.id}
                  level={member.skill_level}
                  embedded
                />
              </VolleyCard>
            </div>
            <VolleyCard as="section" className="volley-form">
              <VolleySectionHeader
                title="Grupo e preferências"
                description="Organize os dias preferidos e as exceções da agenda deste membro."
              />
              <MemberPreferences member={member} embedded />
            </VolleyCard>
          </div>
        </Tabs.Content>
        <Tabs.Content
          value="history"
          forceMount
          hidden={tab !== "history"}
          className="volley-tab-content"
        >
          <div className="volley-form">
            <MemberPoints
              memberId={member.id}
              points={member.points}
              log={log}
            />
            {guestHistory && (
              <VolleyCard as="section" className="volley-form">
                <VolleySectionHeader
                  title="Histórico como convidado"
                  description="Inscrições anteriores vinculadas a este membro. Os horários, responsáveis e chamadas originais foram preservados."
                />
                {guestHistory}
              </VolleyCard>
            )}
            <VolleyCard as="section" className="volley-form">
              <VolleySectionHeader
                title="Convidados deste membro"
                description={`${guestCount} ${guestCount === 1 ? "cadastro vinculado" : "cadastros vinculados"} ao membro.`}
              />
              {guests}
            </VolleyCard>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
