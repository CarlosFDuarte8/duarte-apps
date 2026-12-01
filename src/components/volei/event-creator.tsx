"use client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { VolleyFormCard } from "@/components/volei/page-frame";

import { useState } from "react";
import { createEvents } from "@/app/admin/volei-actions";
import { daysInMonth, weekdayOf } from "@/lib/volei/domain";
import { useRun } from "./use-run";
import "./volei.css";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { EventAdmissionSettings } from "./event-admission-settings";
import { EventMemberSelection } from "./event-member-selection";
import { EventTemplateControls } from "./event-template-controls";
import type { EventTemplate } from "@/lib/volei/organization";

const SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function EventCreator({
  month,
  members,
  templates = [],
}: {
  month: string;
  members: { id: string; name: string }[];
  templates?: EventTemplate[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [preconfirm, setPreconfirm] = useState(false);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [allowMinors, setAllowMinors] = useState(false);
  const [allowGuests, setAllowGuests] = useState(true);
  const [maxTeams, setMaxTeams] = useState(3);
  const [receipt, setReceipt] = useState("");
  const [fields,setFields] = useState({ title:"Vôlei",start_time:"",location:"",notes:"",registration_time:"18:00" });
  const { run, pending, feedback } = useRun({ revalidated: true });
  const total = daysInMonth(month);
  const days = Array.from(
    { length: total },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
  );

  return (
    <VolleyFormCard
      className="sc-form-card"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          async () => {
            setReceipt("");
            const result = await createEvents({
              dates: selected,
              ...fields,
              max_teams: maxTeams,
              allow_minors: allowMinors,
              allow_guests: allowGuests,
              preconfirmed_member_ids: preconfirm ? memberIds : [],
            });
            if (!result.error)
              setReceipt(
                `Encontros criados: ${result.created ?? 0}. Presenças confirmadas: ${result.confirmed ?? 0}.${result.skipped ? ` Datas já existentes preservadas: ${result.skipped}.` : ""}`,
              );
            return result;
          },
          () => setSelected([]),
        );
      }}
    >
      <h2>Adicionar dias de jogo</h2>
      <EventTemplateControls templates={templates} disabled={pending}
        settings={{...fields,max_teams:maxTeams as 3|4,allow_minors:allowMinors,allow_guests:allowGuests,preconfirmed_member_ids:preconfirm ? memberIds : []}}
        onApply={settings=>{
          setFields({title:settings.title,start_time:settings.start_time,location:settings.location,notes:settings.notes,registration_time:settings.registration_time});
          setMaxTeams(settings.max_teams);setAllowMinors(settings.allow_minors);setAllowGuests(settings.allow_guests);
          const available = settings.preconfirmed_member_ids.filter(id=>members.some(member=>member.id===id));
          setMemberIds(available);setPreconfirm(available.length>0);
          setReceipt(available.length!==settings.preconfirmed_member_ids.length ? "Modelo aplicado. Membros indisponíveis foram retirados da seleção inicial. Confira os dados antes de criar." : "Modelo aplicado. Confira as datas e os dados antes de criar.");
        }} />
      <div className="vl-days" role="group" aria-label="Dias do mês">
        {days.map((date) => {
          const day = Number(date.slice(8));
          const on = selected.includes(date);
          return (
            <button
              type="button"
              key={date}
              disabled={pending}
              className="vl-day"
              aria-pressed={on}
              onClick={() =>
                setSelected((cur) =>
                  on ? cur.filter((d) => d !== date) : [...cur, date],
                )
              }
            >
              <small>{SHORT[weekdayOf(date)]}</small>
              <strong>{day}</strong>
            </button>
          );
        })}
      </div>
      <div className="sc-fields">
        <label>
          Times e vagas
          <NativeSelect
            name="max_teams"
            value={String(maxTeams)}
            onChange={(event) => setMaxTeams(Number(event.target.value))}
            disabled={pending}
          >
            <option value="3">3 times · 18 vagas (padrão)</option>
            <option value="4">4 times · 24 vagas (exceção)</option>
          </NativeSelect>
        </label>
        <label>
          Confirmar presença até (Brasília)
          <Input
            type="time"
            name="registration_time"
            value={fields.registration_time}
            onChange={e=>setFields(current=>({...current,registration_time:e.target.value}))}
            required
          />
          <small>
            No dia do jogo. Padrão: 18h. Convidados dependem da autorização
            deste encontro e da liberação pela organização.
          </small>
        </label>
        <label>
          Título
          <Input name="title" value={fields.title} onChange={e=>setFields(current=>({...current,title:e.target.value}))} required maxLength={100} />
        </label>
        <label>
          Horário
          <Input name="start_time" value={fields.start_time} onChange={e=>setFields(current=>({...current,start_time:e.target.value}))} placeholder="19h" maxLength={20} />
        </label>
        <label>
          Local
          <Input name="location" value={fields.location} onChange={e=>setFields(current=>({...current,location:e.target.value}))} maxLength={120} />
        </label>
        <label>
          Observações
          <Input name="notes" value={fields.notes} onChange={e=>setFields(current=>({...current,notes:e.target.value}))} maxLength={500} />
        </label>
      </div>
      <EventAdmissionSettings
        allowMinors={allowMinors}
        onMinorsChange={setAllowMinors}
        allowGuests={allowGuests}
        onGuestsChange={setAllowGuests}
        disabled={pending}
      />
      <label className="vl-check">
        <Checkbox
          checked={preconfirm}
          onCheckedChange={(value) => setPreconfirm(value === true)}
          disabled={pending}
        />
        <span>Deixar membros já confirmados</span>
      </label>
      {preconfirm && (
        <EventMemberSelection
          members={members}
          selected={memberIds}
          onChange={setMemberIds}
          capacity={maxTeams * 6}
          disabled={pending}
        />
      )}
      {preconfirm && !allowMinors && (
        <p className="volley-muted">
          Os membros selecionados precisam ter nascimento informado e 18 anos
          completos no dia de cada encontro.
        </p>
      )}
      {receipt && <p role="status">{receipt}</p>}
      {feedback}
      <Button
        type="submit"
        className="sc-btn"
        disabled={
          pending ||
          selected.length === 0 ||
          (preconfirm && memberIds.length > maxTeams * 6)
        }
      >
        {pending
          ? "Salvando…"
          : `Adicionar ${selected.length || ""} ${selected.length === 1 ? "dia" : "dias"}`}
      </Button>
    </VolleyFormCard>
  );
}
