"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "./phone-input";
import { ProfilePhotoField } from "./profile-photo-field";
import { BirthDateField } from "./birth-date-field";
import "./profile.css";
import { useRun } from "./use-run";

export function ProfileForm({
  name,
  birthDate,
  photoUrl,
  maxDate,
  save,
  emergency,
  birthRequired = false,
}: {
  name: string;
  birthDate?: string | null;
  photoUrl?: string | null;
  maxDate: string;
  birthRequired?: boolean;
  save: (form: FormData) => Promise<{ error: string }>;
  emergency?: {
    emergency_name?: string;
    emergency_phone?: string;
    emergency_relationship?: string;
  };
}) {
  const [birth, setBirth] = useState(birthDate ?? "");
  const [contactName, setContactName] = useState(
    emergency?.emergency_name ?? "",
  );
  const [contactPhone, setContactPhone] = useState(
    emergency?.emergency_phone ?? "",
  );
  const [contactRelationship, setContactRelationship] = useState(
    emergency?.emergency_relationship ?? "",
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [remove, setRemove] = useState(false);
  const [processing, setProcessing] = useState(false);
  const { run, pending, feedback, success } = useRun({ successMessage: "Cadastro atualizado." });
  return (
    <>
      <form
        className="vp-profile-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || processing) return;
          const form = new FormData();
          form.set("birth_date", birth);
          form.set("emergency_name", contactName);
          form.set("emergency_phone", contactPhone);
          form.set("emergency_relationship", contactRelationship);
          form.set("remove_photo", String(remove));
          if (photo) form.set("photo", photo);
          run(() => save(form), undefined, "Salvando cadastro e foto…");
        }}
      >
        <ProfilePhotoField name={name} photoUrl={photoUrl} disabled={pending} onChange={(file, removed) => { setPhoto(file); setRemove(removed); }} onBusyChange={setProcessing} />
        <BirthDateField value={birth} onChange={setBirth} maxDate={maxDate} required={birthRequired} disabled={pending} />
        <fieldset className="vp-emergency">
          <legend>Contato de emergência (opcional)</legend>
          <p>
            Uma pessoa para o responsável contatar se precisar. Para menores,
            pode ser o pai, a mãe ou outro responsável.
          </p>
          <label>
            Nome do contato
            <Input
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              maxLength={100}
            />
          </label>
          <label>
            Telefone do contato
            <PhoneInput value={contactPhone} onChange={setContactPhone} />
          </label>
          <label>
            Vínculo com você
            <Input
              value={contactRelationship}
              onChange={(e) => setContactRelationship(e.target.value)}
              maxLength={60}
              placeholder="Ex.: mãe, pai, cônjuge"
            />
          </label>
        </fieldset>
        <p className="vp-private-note">
          Foto e nascimento ficam disponíveis apenas neste cadastro e no painel
          administrativo. O contato de emergência também é privado.
        </p>
        <Button
          type="submit"
          loading={pending}
          disabled={processing}
        >
          {pending ? "Salvando…" : "Salvar dados do cadastro"}
        </Button>
        {feedback}
        {success && <p role="status" className="vm-success">{success}</p>}
      </form>
    </>
  );
}
