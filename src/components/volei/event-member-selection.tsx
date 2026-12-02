"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { matchesName } from "@/lib/volei/list-search";
import styles from "./event-creator.module.css";

export function EventMemberSelection({
  members,
  selected,
  onChange,
  capacity,
  disabled,
}: {
  members: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  capacity: number;
  disabled: boolean;
}) {
  const [search, setSearch] = useState("");
  const filtered = members.filter((member) => matchesName(member.name, search));
  return (
    <fieldset className={styles.selection} disabled={disabled}>
      <legend>Membros que já ficam confirmados</legend>
      <p className="volley-muted">
        A seleção vale para todos os novos dias escolhidos. Somente membros
        ativos e aprovados podem ser incluídos.
      </p>
      <label>
        Buscar membro
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Nome do membro"
        />
      </label>
      <p role="status">
        {selected.length} de {capacity} vagas selecionadas
      </p>
      <ul
        className={styles.people}
        aria-label="Membros para confirmação antecipada"
      >
        {filtered.map((member) => (
          <li key={member.id}>
            <label className="vl-check">
              <Checkbox
                checked={selected.includes(member.id)}
                disabled={
                  disabled ||
                  (!selected.includes(member.id) && selected.length >= capacity)
                }
                onCheckedChange={(value) =>
                  onChange(
                    value === true
                      ? [...selected, member.id]
                      : selected.filter((id) => id !== member.id),
                  )
                }
              />
              <span>{member.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {!filtered.length && <p>Nenhum membro encontrado.</p>}
      {selected.length > capacity && (
        <p role="alert">Reduza a seleção para respeitar as {capacity} vagas.</p>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || !selected.length}
        onClick={() => onChange([])}
      >
        Limpar seleção de membros
      </Button>
    </fieldset>
  );
}
