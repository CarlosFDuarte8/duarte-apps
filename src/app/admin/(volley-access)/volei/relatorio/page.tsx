import Link from "next/link";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { currentMonth, monthPattern, daysInMonth } from "@/lib/volei/domain";
import { frequencyEvents } from "@/lib/volei/repository";
import { buildMonthlyReport } from "@/lib/volei/monthly-report";
import {
  VolleyFormCard,
  VolleyPageHeader,
} from "@/components/volei/page-frame";
import { MonthlyReport } from "@/components/volei/monthly-report";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import "@/components/volei/report-print.css";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { client } = await requireVoleiAdmin();
  const { mes } = await searchParams;
  const month = mes && monthPattern.test(mes) ? mes : currentMonth();
  const [events, members] = await Promise.all([
    frequencyEvents(client, `${month}-01`, `${month}-${daysInMonth(month)}`),
    client.from("volei_members").select("id,name").order("name"),
  ]);
  if (members.error)
    throw new Error("Não foi possível carregar os nomes para o relatório.");
  return (
    <div className="volley-monthly-report">
      <div className="volley-report-controls">
        <VolleyPageHeader
          eyebrow="Organização · Relatório"
          title="Relatório mensal"
          description="Consulte, imprima ou exporte a participação nos encontros."
          actions={
            <Button asChild variant="outline">
              <Link href="/admin/volei">Voltar aos encontros</Link>
            </Button>
          }
        />
        <VolleyFormCard action="/admin/volei/relatorio">
          <label>
            Mês do relatório
            <Input type="month" name="mes" defaultValue={month} required />
          </label>
          <Button type="submit">Consultar mês</Button>
        </VolleyFormCard>
      </div>
      <MonthlyReport
        report={buildMonthlyReport(month, events, members.data ?? [])}
      />
    </div>
  );
}
