import { requireVoleiAdmin } from "@/lib/volei/auth";
import { EventCreator } from "@/components/volei/event-creator";
import { VolleyDashboard } from "@/components/volei/dashboard";
import { listEvents, listEventCandidates } from "@/lib/volei/repository";
import { currentMonth, monthPattern } from "@/lib/volei/domain";
import { todayTasks } from "@/lib/volei/today-tasks";
import { TodayTasks } from "@/components/volei/today-tasks";
import { requireVoleiPermission } from "@/lib/volei/access";
import { canManageGames } from "@/lib/volei/permissions";
import { managementEvents } from "@/lib/volei/management-data";
import { StaffDashboard } from "@/components/volei/staff-dashboard";
import { listEventTemplates } from "@/lib/volei/organization-repository";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import styles from "@/components/volei/organization.module.css";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;
  const month = mes && monthPattern.test(mes) ? mes : currentMonth();
  const session = await requireVoleiPermission();
  if (!session.access.owner) {
    const items = canManageGames(session.access) ? await managementEvents(session.client,month) : [];
    return <StaffDashboard access={session.access} month={month} items={items} />;
  }
  const { client } = await requireVoleiAdmin();
  const [items, tasks, members,templates] = await Promise.all([listEvents(client, month), todayTasks(client), listEventCandidates(client),listEventTemplates(client)]);
  return (
    <VolleyDashboard
      items={items}
      admin
      month={month}
      tasks={<><div className={styles.actions}><Button asChild variant="outline"><Link href="/admin/volei/historico">Histórico de ações</Link></Button><Button asChild variant="outline"><Link href={`/admin/volei/relatorio?mes=${month}`}>Relatório mensal</Link></Button></div><TodayTasks data={tasks} /></>}
      creator={<EventCreator month={month} members={members} templates={templates} />}
    />
  );
}
