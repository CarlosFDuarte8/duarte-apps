"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveMemberContact } from "@/app/admin/volei-actions";
import { formatPersonName } from "@/lib/volei/person-name";
import type { VoleiMember } from "@/lib/volei/domain";
import { PersonNameInput } from "./person-name-input";
import { PhoneInput } from "./phone-input";
import { useRun } from "./use-run";

export function MemberContactForm({ member }: { member: VoleiMember }) {
  const [name, setName] = useState(formatPersonName(member.name));
  const [phone, setPhone] = useState(member.phone ?? "");
  const { run, pending, feedback, success } = useRun({
    revalidated: true,
    successMessage: "Contato atualizado.",
  });
  return (
    <form
      className="volley-form"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveMemberContact(member.id, { name, phone }));
      }}
    >
      <label>
        Nome
        <PersonNameInput
          value={name}
          onChange={setName}
          required
          maxLength={100}
          disabled={pending}
        />
      </label>
      <label>
        Celular com DDD
        <PhoneInput
          value={phone}
          onChange={setPhone}
          maxLength={22}
          placeholder="(61) 99999-9999"
          disabled={pending}
        />
      </label>
      <p className="volley-muted">
        O telefone identifica o membro e fica privado. Alterá-lo libera o
        cadastro para um novo acesso.
      </p>
      {feedback}
      {success && (
        <p role="status" className="vm-success">
          {success}
        </p>
      )}
      <div className="vl-actions">
        <Button type="submit" loading={pending}>
          Salvar contato
        </Button>
      </div>
    </form>
  );
}
