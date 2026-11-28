"use client";

import { useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { setAttendance } from "@/app/admin/volei-actions";
import type { AttendanceStatus, VoleiMember } from "@/lib/volei/domain";
import { matchesName } from "@/lib/volei/list-search";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { VolleyListFilters } from "./list-filters";
import { useRun } from "./use-run";

export function EventAttendancePanel({ eventId, members, attendance, finalized }: { eventId: string; members: VoleiMember[]; attendance: { member_id: string; status: AttendanceStatus }[]; finalized: boolean }) {
  const { run,pending,feedback } = useRun({ revalidated: true });
  const [search,setSearch] = useState("");
  const visible = members.filter(member => member.membership_status === "approved" && member.is_active && !member.blocked && matchesName(member.name,search));
  const statuses = new Map(attendance.map(row => [row.member_id,row.status]));
  return <VolleyCard as="section"><VolleySectionHeader title="Inscrições dos membros" description="Confirmações respeitam a capacidade e a fila. Convidados são liberados separadamente após uma saída registrada." />
    {feedback}
    <VolleyListFilters search={search} onSearch={setSearch} shown={visible.length} total={members.length} active={!!search} onClear={() => setSearch("")} />
    <div className="sc-table-wrap"><table className="sc-table"><thead><tr><th>Membro</th><th>Situação</th></tr></thead><tbody>{visible.map(member => <tr key={member.id}><td>{member.name}</td><td><NativeSelect aria-label={`Situação de ${member.name}`} value={statuses.get(member.id) ?? "limpar"} disabled={pending || finalized} onChange={event => run(() => setAttendance(eventId,member.id,event.target.value as "confirmado" | "nao_vai" | "limpar"))}>
      <option value="limpar">Pendente</option><option value="confirmado">Confirmado</option><option value="espera" disabled>Na espera</option><option value="reservado" disabled>Reservado</option><option value="ausente" disabled>Ausente</option><option value="nao_vai">Não vai</option>
    </NativeSelect></td></tr>)}</tbody></table></div>
  </VolleyCard>;
}
