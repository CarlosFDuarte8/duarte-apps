"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { identifyByPhone } from "@/app/volei/access-actions";
import { requestMembership } from "@/app/volei/registration-actions";
import type { EnrollmentDraft } from "@/lib/volei/students";
import { PersonNameInput } from "./person-name-input";
import { Button } from "@/components/ui/button";
import { PhoneField } from "./phone-input";
import { ParticipationFields } from "./participation-fields";
import { useRun } from "./use-run";
import { ProfilePhotoField } from "./profile-photo-field";
import { RequiredMark } from "./required-mark";
import { isParticipationComplete } from "@/lib/volei/participation-input";

/** One phone-first flow shared by Meu cadastro and the game registration card. */
export function MemberAccessForm({ eventId, eventDate }: { eventId?: string; eventDate?: string }) {
  const id = useId();
  const [phone, setPhone] = useState("");
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [enrollment, setEnrollment] = useState<EnrollmentDraft>({ isStudent: null, days: [], classTime: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const ready = isParticipationComplete(birthDate, enrollment, eventDate);
  const { run, pending, feedback } = useRun({ revalidated: true, successMessage: "" });

  return <form className="volley-member-access" onSubmit={event => {
    event.preventDefault();
    if (pending || photoBusy) return;
    if (register) {
      if (!ready) return;
      run(() => requestMembership({ eventId, name, phone, birthDate, enrollment }, photo ?? undefined), undefined, "Enviando cadastro para aprovação…");
    } else {
      run(async () => {
        const result = await identifyByPhone(phone);
        if (!result.error) setRegister(!result.found);
        return result;
      }, undefined, "Consultando seu cadastro…");
    }
  }}>
    <p>Informe seu celular para acessar seu cadastro. Se ainda não faz parte do grupo, você pode solicitar sua entrada aqui.</p>
    <p className="volley-muted"><RequiredMark /> Campos obrigatórios.</p>
    <PhoneField label="Celular com DDD" value={phone} onChange={value => {
      setPhone(value); setRegister(false); setPhoto(null); setPhotoBusy(false);
    }} required disabled={pending} />
    {register && <>
      <p role="status">Este número ainda não está cadastrado. Preencha seus dados para solicitar entrada no grupo. O responsável precisa aprovar seu cadastro. Isso não reserva nem confirma vaga em um jogo.</p>
      <label htmlFor={`${id}-name`}><span>Seu nome completo<RequiredMark /></span>
        <PersonNameInput id={`${id}-name`} aria-label="Seu nome completo" value={name} onChange={setName} required minLength={2} maxLength={100} disabled={pending} />
      </label>
      <ProfilePhotoField name={name} disabled={pending} onChange={file => setPhoto(file)} onBusyChange={setPhotoBusy} />
      <ParticipationFields birthDate={birthDate} onBirthDateChange={setBirthDate} enrollment={enrollment} onEnrollmentChange={setEnrollment} disabled={pending} onDate={eventDate} />
    </>}
    {feedback}
    <Button type="submit" loading={pending} loadingText={register ? "Enviando cadastro…" : "Consultando telefone…"} disabled={photoBusy || (register && !ready)}>
      {register ? "Solicitar aprovação do cadastro" : "Continuar com meu celular"}
    </Button>
    <p className="volley-muted">Seu telefone fica privado. Use este mesmo navegador para voltar ao cadastro. Se trocar de aparelho, peça a liberação ao responsável. O número ainda não é validado por SMS. <Link href="/volei/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>.</p>
  </form>;
}
