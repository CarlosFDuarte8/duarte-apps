import { VolleyPageHeader, VolleyCard } from "@/components/volei/page-frame";
import { buildGateList } from "@/lib/volei/gate-list";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiPermission } from "@/lib/volei/access";
import { managementEvent, managementMembers } from "@/lib/volei/management-data";
import { getEvent, listMembers } from "@/lib/volei/repository";
import { formatDate } from "@/lib/volei/domain";
import { PrintGateList } from "@/components/volei/print-gate-list";
import { GateListTables } from "@/components/volei/gate-list-tables";
import { Button } from "@/components/ui/button";
import { publicWhatsAppGroup } from "@/lib/volei/group-settings";
import { WhatsAppGroupPrint } from "@/components/volei/whatsapp-group";
import { VolleyLogo } from "@/components/volei/logo";
import { publicNotices } from "@/lib/volei/notice-repository";
import { NoticePrint } from "@/components/volei/notice-print";
import "@/components/volei/gate-list.css";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { client,access } = await requireVoleiPermission("gate.print");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [found, members, group, notices] = await Promise.all([
    access.owner ? getEvent(client, id) : managementEvent(client,id),
    access.owner ? listMembers(client) : managementMembers(client),
    publicWhatsAppGroup(),
    publicNotices(),
  ]);
  if (!found) notFound();
  const rows = buildGateList(members, found.attendance, found.guests);
  return (
    <div className="gate-page">
      <div className="gate-actions"><VolleyPageHeader eyebrow="CONTROLE DE ACESSO" title="Lista da portaria" description="Membros confirmados e convidados inscritos. Os convidados aguardam liberação para jogar após a saída de membros." actions={<> <Button asChild variant="outline">
          <Link href={`/admin/volei/${id}`}>← Voltar ao jogo</Link>
        </Button>
<PrintGateList /> </>} /></div>
      <VolleyCard as="section" className="gate-sheet" data-variant="print">
        <header>
          <VolleyLogo print />
          <div className="gate-title">
          <span>CONTROLE DE ACESSO · PORTARIA</span>
          <h1>{found.event.title}</h1>
          <h2>{formatDate(found.event.date)}</h2>
          <p>
            {[found.event.start_time, found.event.location]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <strong>Entrada autorizada somente para os nomes abaixo</strong>
          </div>
          <WhatsAppGroupPrint group={group} />
        </header>
        <GateListTables rows={rows} />
        <NoticePrint notices={notices} />
        {!rows.length && <p>Nenhum membro confirmado ou convidado inscrito para este dia.</p>}
        <footer>
          <strong>Total na lista da portaria: {rows.length} pessoas</strong>
          <p>
            Conferir o nome completo antes de autorizar a entrada. Membros na
            espera ou com reserva não confirmada não constam nesta relação.
            Convidados constam separados e não têm vaga garantida no jogo.
          </p>
          <p>
            Responsável pela conferência: ____________________________________
          </p>
          <small>
            Emitida em{" "}
            {new Intl.DateTimeFormat("pt-BR", {
              timeZone: "America/Sao_Paulo",
              dateStyle: "short",
              timeStyle: "short",
            }).format(new Date())}
            . Consulte a organização em caso de atualização da lista.
          </small>
        </footer>
      </VolleyCard>
    </div>
  );
}
