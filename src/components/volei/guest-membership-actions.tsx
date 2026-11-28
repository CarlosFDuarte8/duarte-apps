"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  guestMemberOptions,
  linkGuestToMember,
} from "@/app/admin/volei-guest-member-actions";
import { PersonNameInput } from "./person-name-input";
import { PhoneField } from "./phone-input";
import { BirthDateField } from "./birth-date-field";
import { VolleyModal } from "./modal";
import { useRun } from "./use-run";
import type { GuestProfileRow } from "@/lib/volei/repository";

type Guest = Pick<
  GuestProfileRow,
  "id" | "name" | "phone" | "birth_date" | "member_link"
>;
function GuestMembershipModal({
  guest,
  mode,
}: {
  guest: Guest;
  mode: "merge" | "promote";
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(guest.name);
  const [phone, setPhone] = useState(guest.phone ?? "");
  const [birthDate, setBirthDate] = useState(guest.birth_date ?? "");
  const [memberId, setMemberId] = useState("");
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState<{
    members: { id: string; name: string }[];
    error: string;
  } | null>(null);
  const { run, pending, feedback } = useRun({
    revalidated: true,
    successMessage:
      mode === "merge"
        ? "Convidado vinculado ao membro."
        : "Convidado promovido a membro.",
  });
  useEffect(() => {
    if (!open || mode !== "merge") return;
    let current = true;
    guestMemberOptions()
      .then((value) => {
        if (current) setOptions(value);
      })
      .catch(() => {
        if (current)
          setOptions({
            members: [],
            error:
              "Não foi possível carregar os membros. Feche a janela e tente novamente.",
          });
      });
    return () => {
      current = false;
    };
  }, [open, mode]);
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
  const visible =
    options?.members.filter(
      (member) =>
        member.id === memberId ||
        normalize(member.name).includes(normalize(search)),
    ) ?? [];
  return (
    <VolleyModal
      open={open}
      onOpenChange={setOpen}
      busy={pending}
      title={
        mode === "merge" ? "Mesclar com membro" : "Promover convidado a membro"
      }
      description={guest.name}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`${mode === "merge" ? "Mesclar" : "Promover"} ${guest.name}`}
        >
          {mode === "merge" ? "Mesclar com membro" : "Promover a membro"}
        </Button>
      }
    >
      <form
        className="volley-form"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () =>
              linkGuestToMember(
                mode === "merge"
                  ? { mode, guestId: guest.id, memberId }
                  : { mode, guestId: guest.id, name, phone, birthDate },
              ),
            () => setOpen(false),
          );
        }}
      >
        <p className="volley-muted">
          As inscrições e a chamada dos jogos são preservadas como convidado.
          Este procedimento não confirma nem reserva novas vagas. Nas próximas
          inscrições, a pessoa deve usar o próprio cadastro de membro.
        </p>
        {mode === "merge" ? (
          <>
            <p>
              Confira a identidade antes de mesclar. Os dados já preenchidos do
              membro serão mantidos; somente campos vazios serão completados.
            </p>
            <label>
              Buscar membro pelo nome
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                disabled={pending}
              />
            </label>
            <label>
              Membro que representa esta pessoa
              <NativeSelect
                required
                disabled={pending || !options || !!options.error}
                value={memberId}
                onChange={(event) => setMemberId(event.target.value)}
              >
                <option value="">
                  {options ? "Selecione o membro" : "Carregando membros…"}
                </option>
                {visible.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            {memberId && (
              <p className="volley-muted">
                Membro selecionado:{" "}
                <strong>
                  {
                    options?.members.find((member) => member.id === memberId)
                      ?.name
                  }
                </strong>
              </p>
            )}
            {options?.error && <p role="alert">{options.error}</p>}
            {options && !options.error && visible.length === 0 && (
              <p>
                Nenhum membro encontrado. Confira o nome ou use Promover a
                membro para criar um novo cadastro.
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              O novo cadastro será aprovado. Informe os dados obrigatórios. Se
              essa pessoa já for membro, use Mesclar com membro.
            </p>
            <label>
              Nome completo *
              <PersonNameInput
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={setName}
                disabled={pending}
              />
            </label>
            <PhoneField
              label="Celular com DDD"
              required
              value={phone}
              onChange={setPhone}
              disabled={pending}
            />
            <BirthDateField
              required
              value={birthDate}
              onChange={setBirthDate}
              disabled={pending}
            />
          </>
        )}
        {feedback}
        <Button
          type="submit"
          loading={pending}
          disabled={mode === "merge" && (!memberId || !!options?.error)}
        >
          {mode === "merge"
            ? "Confirmar mesclagem"
            : "Confirmar promoção a membro"}
        </Button>
      </form>
    </VolleyModal>
  );
}

export function GuestMembershipActions({ guest }: { guest: Guest }) {
  if (guest.member_link)
    return (
      <p className="volley-muted">
        Cadastro vinculado a{" "}
        <Link
          className="underline"
          href={`/admin/volei/membros/${guest.member_link.id}`}
        >
          {guest.member_link.name}
        </Link>
        . Os registros anteriores continuam no histórico de convidados.
      </p>
    );
  return (
    <div className="vl-actions">
      <GuestMembershipModal guest={guest} mode="merge" />
      <GuestMembershipModal guest={guest} mode="promote" />
    </div>
  );
}
