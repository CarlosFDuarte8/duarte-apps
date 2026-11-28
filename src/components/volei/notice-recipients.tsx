"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import type { NoticeRecipient } from "@/lib/volei/notices";

export function NoticeRecipients({ options,members,guests,disabled,onChange }: { options: NoticeRecipient[]; members: string[]; guests: string[]; disabled: boolean; onChange: (members: string[],guests: string[]) => void }) {
  const [query,setQuery] = useState("");
  const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("pt-BR");
  const filtered = options.filter(option => normalize(`${option.name} ${option.detail}`).includes(normalize(query)));
  return <fieldset className="volley-field-group vn-recipients" disabled={disabled}>
    <legend>Destinatários *</legend>
    <label>Buscar pessoa<Input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <p>{members.length + guests.length} pessoa(s) selecionada(s). Cada convidado corresponde à inscrição em um encontro.</p>
    <div className="vn-recipient-list">{filtered.map(option => {
      const ids = option.kind === "member" ? members : guests;
      const checked = ids.includes(option.id);
      return <label key={`${option.kind}:${option.id}`} className="vl-check"><Checkbox checked={checked} onCheckedChange={value => {
        const next = value === true ? [...ids,option.id] : ids.filter(id => id !== option.id);
        onChange(option.kind === "member" ? next : members,option.kind === "guest" ? next : guests);
      }} /><span><strong>{option.name}</strong><small>{option.kind === "member" ? "Membro" : "Convidado"} · {option.detail}</small></span></label>;
    })}{!filtered.length && <p>Nenhuma pessoa encontrada.</p>}</div>
  </fieldset>;
}
