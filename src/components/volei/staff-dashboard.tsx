import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canAccess, canManageGames, type VolleyAccess } from "@/lib/volei/permissions";
import type { EventSummary } from "./event-card";
import { VolleyCard, VolleyFormCard, VolleyPageHeader, VolleySectionHeader } from "./page-frame";
import { formatDate } from "@/lib/volei/domain";

export function StaffDashboard({ access, month, items }: { access: VolleyAccess; month: string; items: EventSummary[] }) {
  return <>
    <VolleyPageHeader eyebrow={access.profileName ?? "AUXILIAR DO GRUPO"} title={`Olá, ${access.name?.split(" ")[0] ?? "auxiliar"}`} description="Ajude na organização usando as tarefas liberadas para seu perfil." />
    {(canAccess(access,"members.review") || canAccess(access,"members.status")) && <VolleyCard as="section"><VolleySectionHeader title="Membros do grupo" description="Confira os cadastros e utilize as ações autorizadas para seu perfil." actions={<Button asChild><Link href="/admin/volei/membros">Gerenciar membros</Link></Button>} /></VolleyCard>}
    {canManageGames(access) && <>
      <VolleyFormCard className="vm-period" action="/admin/volei"><label>Mês dos encontros<Input type="month" name="mes" defaultValue={month} required /></label><Button type="submit">Ver encontros</Button></VolleyFormCard>
      <div className="volley-form">{items.map(item => <VolleyCard as="section" key={item.event.id}><VolleySectionHeader title={`${item.event.title} · ${formatDate(item.event.date)}`} description={`${item.confirmed} confirmados · ${(item.waiting ?? 0) + (item.guestsWaiting ?? 0)} na espera`} actions={<Button asChild variant="outline"><Link href={`/admin/volei/${item.event.id}`}>Abrir encontro</Link></Button>} /></VolleyCard>)}</div>
      {!items.length && <VolleyCard>Nenhum encontro cadastrado neste mês.</VolleyCard>}
    </>}
  </>;
}
